import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CHAT_MODEL, getOpenAIClient, hasOpenAIApiKey } from "@/lib/ai/openai";
import { searchDocs } from "@/lib/ai/vectorSearch";
import { rateLimit, tryConsumeDailyBudget } from "@/lib/rateLimit";
import { readBoundedJsonBody } from "@/lib/apiRequestGuards";
import type { ChatMessage, RetrievedDocChunk } from "@/lib/ai/types";

// Per-caller request limit (first line of defence; durable across instances).
const RATE_LIMIT_PER_MIN = 20;
// Hard global cap on paid model calls per UTC day. Bounds worst-case OpenAI spend
// even when a caller spoofs X-Forwarded-For to dodge the per-caller limit above.
const AI_DAILY_MODEL_CALL_BUDGET = Number(process.env.AI_DAILY_MODEL_CALL_BUDGET) || 2000;

// Block Zcash private keys, seed phrases, and addresses from reaching OpenAI.
const SENSITIVE_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bu[a-z0-9]{80,}\b/i,       label: "Zcash unified address" },
  { pattern: /\bzs1[a-z0-9]{76,}\b/i,     label: "Zcash shielded address" },
  { pattern: /\bt1[a-zA-Z0-9]{33}\b/,     label: "Zcash transparent address" },
  { pattern: /\bzxviews[a-z0-9]{80,}\b/i, label: "Zcash viewing key" },
  { pattern: /\bsecret-spending-key\b/i,   label: "Zcash spending key" },
  { pattern: /\b([a-z]{3,8}\s){11,23}[a-z]{3,8}\b/, label: "seed phrase" },
  { pattern: /\b[0-9a-f]{60,}\b/i,        label: "private key" },
];

function containsSensitiveData(text: string): string | null {
  for (const { pattern, label } of SENSITIVE_PATTERNS) {
    if (pattern.test(text)) return label;
  }
  return null;
}

const RequestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  pageUrl: z.string().url().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      })
    )
    .max(20)
    .optional(),
});

const REQUEST_TIMEOUT_MS = 60_000;
const MAX_OUTPUT_TOKENS = 800;
const MAX_HISTORY_CHARS = 6_000;

const SYSTEM_PROMPT_WITH_DOCS = `You are the ZecHub AI assistant — an expert on Zcash and the ZecHub wiki.
Answer the user's question using ONLY the documentation sections provided below.
Be concise and accurate. Do NOT reference "sections", "excerpts", or numbered sources in your answer.
After your answer, output exactly this block (replace the placeholder with the actual links given):

**Sources:**
{SOURCE_LINKS}`;

const SYSTEM_PROMPT_FALLBACK = `You are the ZecHub AI assistant — a knowledgeable assistant about Zcash, ZecHub, and the broader Zcash ecosystem.
The documentation search did not return results for this question, so answer from your general knowledge about Zcash and ZecHub.
Be accurate and helpful. Remind the user at the end of your answer that for the most up-to-date details they can visit zechub.wiki.`;

const AI_BUDGET_EXCEEDED_ANSWER =
  "The ZecHub AI assistant has reached its usage limit for today and is temporarily unavailable.\n\n" +
  "Please try again later, or browse the full documentation at [zechub.wiki](https://zechub.wiki).";

const OUT_OF_SCOPE_ANSWER =
  "I'm ZecHub AI, specialized in answering questions about the **ZecHub wiki** and the **Zcash ecosystem** — topics like shielded transactions, ZEC, wallets, privacy features, the ZecHub DAO, and community resources.\n\n" +
  "Your question doesn't seem to be related to those topics, so I can't provide a useful answer here.\n\n" +
  "If you have a question about Zcash or ZecHub, feel free to ask! You can also browse the full documentation at [zechub.wiki](https://zechub.wiki).";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Request timed out")), ms)
  );
  return Promise.race([promise, timeout]);
}

function getCallerIp(req: NextRequest): string {
  // The leftmost x-forwarded-for entry is client-supplied and spoofable, so it
  // must not key the rate limiter: rotating it would mint a fresh bucket per
  // request and defeat the only cost control on this endpoint. Trust only the
  // hop appended by our own proxy, reading TRUSTED_PROXY_HOPS entries in from
  // the right (default 1, e.g. the platform edge).
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? "1") || 1);
    const idx = parts.length - hops;
    if (idx >= 0 && parts[idx]) return parts[idx];
  }
  return req.headers.get("x-real-ip")?.trim() ?? "unknown";
}

function pathToWikiUrl(rawPath: string): string {
  const withoutExt = rawPath.replace(/\.md$/i, "");
  const pagePath = withoutExt
    .replace(/^zechub-wiki\//, "")
    .replace(/^zechub\//, "");
  return `https://zechub.wiki/${pagePath}`;
}

function pathToTitle(rawPath: string): string {
  const cleaned = rawPath
    .replace(/^zechub-wiki\//, "")
    .replace(/^zechub\//, "")
    .replace(/\.md$/i, "");

  const parts = cleaned.split("/").filter(Boolean);
  const relevant = parts.slice(-2);

  return relevant
    .map((seg) =>
      seg
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .trim()
    )
    .join(" — ");
}

function buildContextBlock(chunks: RetrievedDocChunk[]): string {
  return chunks
    .map((c, i) => {
      const path = (c.metadata?.path as string) ?? "";
      const url = path ? pathToWikiUrl(path) : (c.metadata?.url as string) ?? "";
      const label = path ? pathToTitle(path) : "ZecHub Wiki";
      return `--- Section ${i + 1}: ${label} (${url}) ---\n${c.content}`;
    })
    .join("\n\n");
}

function buildSourceLinks(chunks: RetrievedDocChunk[]): string {
  const seen = new Set<string>();
  const links: string[] = [];

  for (const chunk of chunks) {
    const path = (chunk.metadata?.path as string) ?? "";
    const url = path ? pathToWikiUrl(path) : (chunk.metadata?.url as string) ?? "";
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const title = path ? pathToTitle(path) : "ZecHub Wiki";
    links.push(`- [${title}](${url})`);
  }

  return links.join("\n");
}

export async function POST(req: NextRequest) {
  const ip = getCallerIp(req);
  const { allowed, retryAfterMs } = await rateLimit({
    key: `ai:${ip}`,
    limit: RATE_LIMIT_PER_MIN,
    windowSeconds: 60,
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const bodyResult = await readBoundedJsonBody(req);
  if (!bodyResult.ok) {
    return NextResponse.json({ error: bodyResult.error }, { status: bodyResult.status });
  }
  const body: unknown = bodyResult.body;

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { message, pageUrl, history = [] } = parsed.data;

  if (!hasOpenAIApiKey()) {
    return NextResponse.json(
      {
        error:
          "The AI assistant is temporarily unavailable because OPENAI_API_KEY is not configured on the server.",
      },
      { status: 503 }
    );
  }

  const sensitiveMatch = containsSensitiveData(message);
  if (sensitiveMatch) {
    return NextResponse.json(
      {
        error: `Your message appears to contain a ${sensitiveMatch}. For your security, private keys, seed phrases, and wallet addresses should never be shared with any third-party service.`,
      },
      { status: 400 }
    );
  }

  // history is forwarded to OpenAI as well, so scan it like message and keep only
  // the most recent turns within a size budget.
  const trimmedHistory: typeof history = [];
  let historyChars = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const turn = history[i];
    const sensitiveTurn = containsSensitiveData(turn.content);
    if (sensitiveTurn) {
      return NextResponse.json(
        {
          error: `Your conversation history appears to contain a ${sensitiveTurn}. Please remove it and try again.`,
        },
        { status: 400 }
      );
    }
    historyChars += turn.content.length;
    if (historyChars > MAX_HISTORY_CHARS) break;
    trimmedHistory.unshift(turn);
  }

  const requestStart = Date.now();
  console.log(`[/api/ai] → request | page=${pageUrl ?? "none"} | historyTurns=${trimmedHistory.length}`);

  try {
    const answer = await withTimeout(
      (async () => {
        const { chunks, searchAvailable, outOfScope } = await searchDocs(message, pageUrl);
        const hasContext = chunks.length > 0;

        if (outOfScope) {
          console.log("[/api/ai] mode=OUT_OF_SCOPE | skipping OpenAI call");
          return OUT_OF_SCOPE_ANSWER;
        }

        let systemPrompt: string;
        let contextInjection: string;

        if (hasContext) {
          const sourceLinks = buildSourceLinks(chunks);
          systemPrompt = SYSTEM_PROMPT_WITH_DOCS.replace("{SOURCE_LINKS}", sourceLinks);
          contextInjection = `Use the following documentation sections to answer:\n\n${buildContextBlock(chunks)}`;
          console.log(`[/api/ai] mode=RAG | chunks=${chunks.length} | searchAvailable=${searchAvailable}`);
        } else {
          systemPrompt = SYSTEM_PROMPT_FALLBACK;
          contextInjection =
            searchAvailable === null
              ? "Note: The documentation search is currently unavailable. Answer from general knowledge."
              : "Note: No documentation excerpts matched this query. Answer from general knowledge about Zcash and ZecHub.";
          console.log(`[/api/ai] mode=FALLBACK | chunks=0 | searchAvailable=${searchAvailable}`);
        }

        const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
          { role: "system", content: systemPrompt },
          { role: "user", content: contextInjection },
          ...trimmedHistory.map((h: ChatMessage) => ({
            role: h.role as "user" | "assistant",
            content: h.content,
          })),
          { role: "user", content: message },
        ];

        // Hard global daily cap on paid model calls. When exhausted, degrade
        // gracefully rather than spending beyond budget — this is the backstop
        // that bounds worst-case cost even if per-caller limiting is bypassed.
        if (!(await tryConsumeDailyBudget("ai-model-calls", AI_DAILY_MODEL_CALL_BUDGET))) {
          console.warn("[/api/ai] daily model-call budget exhausted — skipping OpenAI call");
          return AI_BUDGET_EXCEEDED_ANSWER;
        }

        const llmStart = Date.now();
        const openai = getOpenAIClient();
        // Cap the output and cancel the upstream call on the deadline, otherwise a
        // timed-out request is still billed to completion.
        const response = await (async () => {
          const abortController = new AbortController();
          const abortTimer = setTimeout(() => abortController.abort(), REQUEST_TIMEOUT_MS);
          try {
            return await openai.responses.create(
              {
                model: CHAT_MODEL,
                input: messages,
                max_output_tokens: MAX_OUTPUT_TOKENS,
              },
              { signal: abortController.signal }
            );
          } finally {
            clearTimeout(abortTimer);
          }
        })();
        console.log(`[/api/ai] OpenAI ok — ${Date.now() - llmStart}ms | model=${CHAT_MODEL}`);

        return response.output_text ?? "";
      })(),
      REQUEST_TIMEOUT_MS
    );

    console.log(`[/api/ai] ✓ done — total=${Date.now() - requestStart}ms`);
    return NextResponse.json({ answer });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
    const isTimeout = msg === "Request timed out" || (err instanceof Error && err.name === "AbortError");
    console.error(`[/api/ai] ✗ error — total=${Date.now() - requestStart}ms | ${msg}`);
    return NextResponse.json(
      { error: isTimeout ? "The request took too long. Try again." : "Failed to get answer." },
      { status: isTimeout ? 504 : 500 }
    );
  }
}
