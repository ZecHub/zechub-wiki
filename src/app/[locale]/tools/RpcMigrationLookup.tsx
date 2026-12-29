"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  CircleX,
  Copy,
  Info,
} from "lucide-react";
import {
  RPC_MIGRATION_CATALOG,
  filterMigrationCatalog,
  scanMigrationSnippet,
  type ParameterHazard,
  type RpcMigrationEntry,
  type RpcOrigin,
  type RpcOwner,
  type RpcStatus,
  type SidecarCompat,
} from "./helper/rpcMigration";

// Lookup table and local snippet checker for zcashd -> Z3 (Zebra, Zaino, Zallet)
// RPC and config migrations. Everything runs in the browser; nothing is fetched.

const INPUT_CLASS = [
  "w-full bg-zinc-50 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040]",
  "focus:border-brand focus:ring-2 focus:ring-brand/15",
  "rounded-xl px-3.5 py-2.5 text-[14px] font-mono outline-none transition-all duration-200",
  "text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-[#4a5a6e]",
].join(" ");

const SELECT_CLASS = [
  "w-full bg-zinc-50 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040]",
  "focus:border-brand focus:ring-2 focus:ring-brand/15",
  "rounded-xl px-3 py-2.5 text-[13px] outline-none transition-all duration-200",
  "text-zinc-900 dark:text-white",
].join(" ");

const LABEL_CLASS =
  "block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-[#5a6a7e] mb-1.5 ml-1";

const CARD_CLASS =
  "rounded-xl border border-zinc-200 dark:border-[#243040] bg-zinc-50 dark:bg-[#0f1720] px-4 py-4";

const QUICK_EXAMPLES = [
  "getblock",
  "z_sendmany",
  "z_getbalance",
  "pczt_create",
  "zmqpubhashblock",
  "-walletnotify",
] as const;

const SAMPLE_SNIPPET = [
  "# Legacy zcashd payout script & config excerpt",
  'zcash-cli getblock "$BLOCK_HASH" true',
  'zcash-cli z_getbalance "$TREASURY_ADDR"',
  'zcash-cli z_sendmany "ANY_TADDR" \'[{"address":"u1example","amount":0.25}]\' 1 0.0001',
  'zcash-cli z_shieldcoinbase "*" "u1example"',
  "zmqpubhashblock=tcp://127.0.0.1:28332",
  "walletnotify=/usr/local/bin/on-tx.sh %s",
].join("\n");

const INITIAL_VISIBLE_COUNT = 25;

const OWNER_META: Record<RpcOwner, { label: string; className: string }> = {
  zebra: {
    label: "Zebra (:8232)",
    className:
      "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  zallet: {
    label: "Zallet (:28232)",
    className:
      "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
  zaino: {
    label: "Zaino gRPC (:8137)",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  none: {
    label: "No Z3 service",
    className:
      "border-zinc-400/30 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
  },
};

const STATUS_CLASS: Record<RpcStatus, string> = {
  Done: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Partial:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  Stub: "border-zinc-400/30 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  Replaced:
    "border-brand/30 bg-brand/10 text-brand dark:text-brand-soft",
  Planned:
    "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  Deferred:
    "border-zinc-400/30 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
  Undecided:
    "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  Retired:
    "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
};

const ORIGIN_BADGE: Record<RpcOrigin, string | null> = {
  zcashd_legacy: null,
  zebra_new: "New in Zebra",
  zallet_new: "New in Zallet",
  integration: "Config / Hook",
};

export default function RpcMigrationLookup() {
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState<"all" | RpcOwner>("all");
  const [status, setStatus] = useState<"all" | RpcStatus>("all");
  const [sidecarCompat, setSidecarCompat] = useState<"all" | SidecarCompat>("all");
  const [origin, setOrigin] = useState<"all" | RpcOrigin | "z3_new">("all");
  const [hazardsOnly, setHazardsOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [snippet, setSnippet] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const hasActiveFilters =
    query.trim() !== "" ||
    owner !== "all" ||
    status !== "all" ||
    sidecarCompat !== "all" ||
    origin !== "all" ||
    hazardsOnly;

  const filtered = useMemo(
    () =>
      filterMigrationCatalog({
        query,
        owner,
        status,
        sidecarCompat,
        origin,
        hazardsOnly,
      }),
    [query, owner, status, sidecarCompat, origin, hazardsOnly],
  );

  const visibleEntries =
    showAll || hasActiveFilters
      ? filtered
      : filtered.slice(0, INITIAL_VISIBLE_COUNT);

  const findings = useMemo(
    () => (snippet.trim() ? scanMigrationSnippet(snippet) : []),
    [snippet],
  );

  const triggeredHazardCount = useMemo(
    () => findings.reduce((sum, f) => sum + f.triggeredHazards.length, 0),
    [findings],
  );

  function resetFilters() {
    setQuery("");
    setOwner("all");
    setStatus("all");
    setSidecarCompat("all");
    setOrigin("all");
    setHazardsOnly(false);
    setShowAll(false);
  }

  async function copyExample(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1500);
    } catch {
      setCopiedId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-3 rounded-xl bg-brand/5 border border-brand/10 px-4 py-3 text-sm text-zinc-500 dark:text-[#7a8a9e]">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <p className="m-0">
          Look up where a legacy <code className="font-mono text-[13px]">zcashd</code>{" "}
          JSON-RPC method, ZeroMQ topic, or <code className="font-mono text-[13px]">zcash.conf</code>{" "}
          hook moved in the Z3 stack (<strong>Zebra 8+</strong> on{" "}
          <code className="font-mono text-[13px]">:8232</code>,{" "}
          <strong>Zallet</strong> on{" "}
          <code className="font-mono text-[13px]">:28232</code>, and{" "}
          <strong>Zaino</strong> gRPC on{" "}
          <code className="font-mono text-[13px]">:8137</code>). Everything runs in
          your browser; nothing is sent anywhere.
        </p>
      </div>

      {/* Collapsible local script & config checker */}
      <div className="rounded-xl border border-zinc-200 dark:border-[#243040] bg-zinc-50/70 dark:bg-[#0f1720]/70">
        <button
          type="button"
          aria-expanded={scannerOpen}
          onClick={() => setScannerOpen((open) => !open)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-zinc-800 hover:text-brand dark:text-white dark:hover:text-brand-soft"
        >
          <span>Check a script or zcash.conf snippet</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
              scannerOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {scannerOpen && (
          <div className="space-y-3 border-t border-zinc-200 dark:border-[#243040] px-4 py-4">
            <div>
              <div className="flex items-end justify-between gap-2">
                <label htmlFor="rpc-snippet-input" className={LABEL_CLASS}>
                  Script, curl call, or zcash.conf lines
                </label>
                <div className="mb-1.5 flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSnippet(SAMPLE_SNIPPET)}
                    className="font-semibold text-zinc-500 hover:text-brand dark:text-[#7a8a9e]"
                  >
                    Try an example
                  </button>
                  {snippet && (
                    <button
                      type="button"
                      onClick={() => setSnippet("")}
                      className="font-semibold text-zinc-400 hover:text-brand dark:text-[#5a6a7e]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <textarea
                id="rpc-snippet-input"
                rows={5}
                spellCheck={false}
                autoComplete="off"
                value={snippet}
                onChange={(e) => setSnippet(e.target.value)}
                placeholder={'zcash-cli getblock "$HASH" true\nzmqpubhashblock=tcp://127.0.0.1:28332'}
                className={INPUT_CLASS}
              />
            </div>

            {snippet.trim() !== "" && (
              <div aria-live="polite" className="space-y-2.5">
                <div
                  data-testid="rpc-scan-summary"
                  className="text-xs font-medium text-zinc-500 dark:text-[#7a8a9e]"
                >
                  {findings.length === 0
                    ? "No legacy zcashd RPCs, ZMQ topics, /rest/ paths, or notify hooks matched."
                    : `Found ${findings.length} legacy reference${
                        findings.length === 1 ? "" : "s"
                      }${
                        triggeredHazardCount > 0
                          ? ` (${triggeredHazardCount} call-site parameter hazard${
                              triggeredHazardCount === 1 ? "" : "s"
                            })`
                          : ""
                      }.`}
                </div>

                {findings.map((finding, idx) => (
                  <div
                    key={`${finding.line}-${finding.entry.id}-${idx}`}
                    data-testid="rpc-scan-finding"
                    className="rounded-lg border border-zinc-200 dark:border-[#243040] bg-white dark:bg-[#131d29] px-3.5 py-3 text-sm space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-zinc-400 dark:text-[#5a6a7e]">
                          L{finding.line}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setQuery(finding.entry.method);
                            setOwner("all");
                            setStatus("all");
                            setSidecarCompat("all");
                            setOrigin("all");
                            setHazardsOnly(false);
                          }}
                          className="font-mono text-[13px] font-semibold text-brand hover:underline"
                        >
                          {finding.entry.method}
                        </button>
                        <Badge className={OWNER_META[finding.entry.owner].className}>
                          {OWNER_META[finding.entry.owner].label}
                        </Badge>
                        <Badge className={STATUS_CLASS[finding.entry.status]}>
                          {finding.entry.status}
                        </Badge>
                      </div>
                    </div>
                    <p className="m-0 text-xs text-zinc-600 dark:text-[#9aa8b8]">
                      {finding.entry.summary}
                    </p>
                    {finding.triggeredHazards.length > 0 && (
                      <HazardList hazards={finding.triggeredHazards} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Search & filters */}
      <div className="space-y-3">
        <div>
          <div className="flex items-end justify-between gap-2">
            <label htmlFor="rpc-migration-search" className={LABEL_CLASS}>
              Search RPC method, hook, or category
            </label>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mb-1.5 text-xs font-semibold text-zinc-500 hover:text-brand dark:text-[#7a8a9e]"
              >
                Reset filters
              </button>
            )}
          </div>
          <input
            id="rpc-migration-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            placeholder="e.g. getblock, z_sendmany, pczt_create, zmqpubhashblock..."
            className={INPUT_CLASS}
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-zinc-400 dark:text-[#5a6a7e]">Examples:</span>
            {QUICK_EXAMPLES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setQuery(item)}
                className="rounded-md border border-zinc-200 dark:border-[#243040] px-2 py-0.5 font-mono text-[12px] text-zinc-600 hover:border-brand hover:text-brand dark:text-[#9aa8b8]"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 imd:grid-cols-2 md:grid-cols-4">
          <div>
            <label htmlFor="rpc-filter-owner" className={LABEL_CLASS}>
              Z3 target
            </label>
            <select
              id="rpc-filter-owner"
              value={owner}
              onChange={(e) => setOwner(e.target.value as "all" | RpcOwner)}
              className={SELECT_CLASS}
            >
              <option value="all">All targets</option>
              <option value="zebra">Zebra (:8232)</option>
              <option value="zallet">Zallet (:28232)</option>
              <option value="zaino">Zaino gRPC (:8137)</option>
              <option value="none">Retired / None</option>
            </select>
          </div>

          <div>
            <label htmlFor="rpc-filter-status" className={LABEL_CLASS}>
              Status
            </label>
            <select
              id="rpc-filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as "all" | RpcStatus)}
              className={SELECT_CLASS}
            >
              <option value="all">All statuses</option>
              <option value="Done">Done</option>
              <option value="Partial">Partial (schema diff)</option>
              <option value="Replaced">Replaced</option>
              <option value="Planned">Planned</option>
              <option value="Deferred">Deferred (v2 P2P)</option>
              <option value="Stub">Stub (no-op)</option>
              <option value="Undecided">Undecided</option>
              <option value="Retired">Retired</option>
            </select>
          </div>

          <div>
            <label htmlFor="rpc-filter-sidecar" className={LABEL_CLASS}>
              zcashd-compat sidecar
            </label>
            <select
              id="rpc-filter-sidecar"
              value={sidecarCompat}
              onChange={(e) =>
                setSidecarCompat(e.target.value as "all" | SidecarCompat)
              }
              className={SELECT_CLASS}
            >
              <option value="all">All sidecar modes</option>
              <option value="supported">No sidecar restriction</option>
              <option value="pool_restricted">Pool-restricted (†)</option>
              <option value="excluded">Excluded (*)</option>
              <option value="z3_only">Z3-native RPC</option>
              <option value="not_applicable">Config / non-RPC</option>
            </select>
          </div>

          <div>
            <label htmlFor="rpc-filter-origin" className={LABEL_CLASS}>
              Entry set
            </label>
            <select
              id="rpc-filter-origin"
              value={origin}
              onChange={(e) =>
                setOrigin(e.target.value as "all" | RpcOrigin | "z3_new")
              }
              className={SELECT_CLASS}
            >
              <option value="all">All entries (163)</option>
              <option value="zcashd_legacy">Legacy zcashd RPCs (135)</option>
              <option value="z3_new">New Z3 RPCs (19)</option>
              <option value="integration">ZMQ / REST / Hooks (9)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-[#9aa8b8]">
            <input
              type="checkbox"
              checked={hazardsOnly}
              onChange={(e) => setHazardsOnly(e.target.checked)}
              className="accent-[#1984c7]"
            />
            Only entries with call-site parameter hazards
          </label>

          <span
            data-testid="rpc-result-count"
            className="text-xs text-zinc-400 dark:text-[#5a6a7e]"
          >
            Showing {visibleEntries.length} of {filtered.length} matching entries
            {filtered.length !== RPC_MIGRATION_CATALOG.length
              ? ` (${RPC_MIGRATION_CATALOG.length} total)`
              : ""}
          </span>
        </div>
      </div>

      {/* Results list */}
      <div aria-live="polite" className="space-y-3">
        {visibleEntries.length === 0 ? (
          <div className={CARD_CLASS}>
            <p className="m-0 text-sm text-zinc-500 dark:text-[#7a8a9e]">
              No RPCs or hooks match the current filters.
            </p>
          </div>
        ) : (
          visibleEntries.map((item) => (
            <MigrationEntryCard
              key={item.id}
              item={item}
              copied={copiedId === item.id}
              onCopy={() => void copyExample(item.id, item.example)}
            />
          ))
        )}

        {!showAll && !hasActiveFilters && filtered.length > INITIAL_VISIBLE_COUNT && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="w-full rounded-xl border border-zinc-200 dark:border-[#243040] bg-zinc-50 dark:bg-[#0f1720] px-4 py-2.5 text-xs font-semibold text-zinc-600 hover:border-brand hover:text-brand dark:text-[#9aa8b8]"
          >
            Show all {filtered.length} entries
          </button>
        )}
      </div>

      <p className="m-0 text-xs leading-relaxed text-zinc-400 dark:text-[#5a6a7e]">
        Sidecar markers follow{" "}
        <a
          href="https://zebra.zfnd.org"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand hover:underline"
        >
          The Zebra Book
        </a>
        : <code className="font-mono">†</code> marks methods where{" "}
        <code className="font-mono">zcashd-compat</code> restricts Ironwood and
        post-NU6.3 Orchard pools, and <code className="font-mono">*</code> marks
        methods excluded from the sidecar (<code className="font-mono">-32601</code>).
      </p>
    </div>
  );
}

function Badge({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${className}`}
    >
      {children}
    </span>
  );
}

function HazardList({ hazards }: { hazards: readonly ParameterHazard[] }) {
  return (
    <ul className="m-0 list-none space-y-1.5 p-0">
      {hazards.map((hazard) => {
        const isError = hazard.severity === "error";
        return (
          <li
            key={hazard.id}
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              isError
                ? "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
            }`}
          >
            {isError ? (
              <CircleX
                aria-label="Breaking change"
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500"
              />
            ) : (
              <AlertTriangle
                aria-label="Warning"
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
              />
            )}
            <div className="min-w-0 leading-relaxed">
              <div className="font-semibold">{hazard.message}</div>
              {hazard.remediation && (
                <div className="opacity-90">{hazard.remediation}</div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function MigrationEntryCard({
  item,
  copied,
  onCopy,
}: {
  item: RpcMigrationEntry;
  copied: boolean;
  onCopy: () => void;
}) {
  const originLabel = ORIGIN_BADGE[item.origin];

  return (
    <div className={CARD_CLASS} data-testid="rpc-migration-entry">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <code className="font-mono text-[15px] font-bold text-zinc-900 dark:text-white">
            {item.method}
          </code>
          {item.sidecarMarker && (
            <span
              title={
                item.sidecarCompat === "pool_restricted"
                  ? "Pool-restricted in zcashd-compat sidecar"
                  : "Excluded from zcashd-compat sidecar (-32601)"
              }
              className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300"
            >
              sidecar {item.sidecarMarker}
            </span>
          )}
          <Badge className={OWNER_META[item.owner].className}>
            {OWNER_META[item.owner].label}
          </Badge>
          <Badge className={STATUS_CLASS[item.status]}>{item.status}</Badge>
          {originLabel && (
            <Badge className="border-brand/30 bg-brand/10 text-brand dark:text-brand-soft">
              {originLabel}
            </Badge>
          )}
        </div>

        <span className="font-mono text-[11px] text-zinc-400 dark:text-[#5a6a7e]">
          {item.category} · {item.sinceVersion}
        </span>
      </div>

      <p className="mb-0 mt-2 text-sm leading-relaxed text-zinc-700 dark:text-[#c5d0dc]">
        {item.summary}
      </p>

      {item.hazards && item.hazards.length > 0 && (
        <div className="mt-3">
          <HazardList hazards={item.hazards} />
        </div>
      )}

      {item.fieldNotes && item.fieldNotes.length > 0 && (
        <ul className="mb-0 mt-2.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-zinc-500 dark:text-[#8c9bae]">
          {item.fieldNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}

      {item.example && (
        <div className="mt-3 rounded-lg border border-zinc-200 dark:border-[#1e2a38] bg-white dark:bg-[#0a1017] px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-[#5a6a7e]">
              Z3 usage / migration note
            </span>
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              {copied ? (
                <>
                  <Check aria-hidden="true" className="h-3.5 w-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </button>
          </div>
          <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-zinc-700 dark:text-[#9aa8b8]">
            {item.example}
          </pre>
        </div>
      )}
    </div>
  );
}
