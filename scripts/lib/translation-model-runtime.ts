import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const QUESTION_ID = "is_english";
const LANGUAGE_INSTRUCTIONS =
  "Is the text written in English? Choose English if it is English, including untranslated English text copied from the source. Otherwise choose Not English.";
const LANGUAGE_CRITERIA = {
  english: "English",
  non_english: "Not English",
};

const OMG_LAYOUT = {
  layout: "label",
  turn_start: "<|im_start|>",
  turn_end: "<|im_end|>",
  user: "user",
  model: "assistant",
  bos: false,
  assistant_prefix: [],
};
const OMG_LAYOUT_JSON = JSON.stringify(OMG_LAYOUT);

export interface TranslationModelArtifact {
  label: string;
  repo: string;
  revision: string;
  dtype: string;
  notes?: string;
}

export interface TranslationModelCatalog {
  locked: string;
  models: Record<string, TranslationModelArtifact>;
}

export interface TranslationModelDecision {
  modelId: string;
  choice: string;
  probabilities: Record<string, number>;
  confidence: number;
  englishProbability: number;
  predictedEnglish: boolean;
  candidateMass: Record<string, number>;
  inputTokens: number;
}

export interface TranslationDecisionRuntime {
  modelId: string;
  artifact: TranslationModelArtifact;
  labels: string;
  decide(
    text: string,
    options?: {
      orders?: number;
      calibrate?: boolean;
      temperature?: number;
    },
  ): Promise<TranslationModelDecision>;
  dispose(): Promise<void>;
}

interface ChoiceQuestion {
  type: "choice";
  instructions: string;
  criteria: Record<string, string>;
}

interface DecisionRequest {
  model: string;
  state: string;
  questions: Record<string, ChoiceQuestion>;
}

interface OmgSegment {
  kind: string;
  value: string;
}

interface OmgBranch {
  id: string;
  keys: string[];
  order: number[];
  segments: OmgSegment[];
}

interface OmgPlan {
  prefix: OmgSegment[];
  branches: OmgBranch[];
}

interface OmgChoiceAnswer {
  type: "choice";
  choice: string;
  probabilities: Record<string, number>;
  confidence: number;
}

interface OmgAnswerResponse {
  response: {
    model: string;
    answers: Record<string, OmgChoiceAnswer>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  diagnostics?: {
    candidate_mass?: Record<string, number>;
  };
}

const catalogPath = () =>
  fileURLToPath(new URL("../translation-models.json", import.meta.url));

export function readTranslationModelCatalog(): TranslationModelCatalog {
  return JSON.parse(readFileSync(catalogPath(), "utf8")) as TranslationModelCatalog;
}

export function getTranslationModelArtifact(
  modelId?: string,
): { modelId: string; artifact: TranslationModelArtifact } {
  const catalog = readTranslationModelCatalog();
  const resolvedId = modelId ?? catalog.locked;
  const artifact = catalog.models[resolvedId];
  if (!artifact) {
    throw new Error(
      `unknown translation model ${JSON.stringify(resolvedId)}; available: ${Object.keys(
        catalog.models,
      ).join(", ")}`,
    );
  }
  return { modelId: resolvedId, artifact };
}

export function lockTranslationModel(modelId: string): TranslationModelCatalog {
  const catalog = readTranslationModelCatalog();
  if (!catalog.models[modelId]) {
    throw new Error(
      `unknown translation model ${JSON.stringify(modelId)}; available: ${Object.keys(
        catalog.models,
      ).join(", ")}`,
    );
  }
  catalog.locked = modelId;
  writeFileSync(catalogPath(), `${JSON.stringify(catalog, null, 2)}\n`);
  return catalog;
}

export function buildLanguageCriteria(): Record<string, string> {
  return { ...LANGUAGE_CRITERIA };
}

export function buildLanguageDecisionRequest(
  text: string,
  modelId = "translation-model",
): DecisionRequest {
  return {
    model: modelId,
    state: text,
    questions: {
      [QUESTION_ID]: {
        type: "choice",
        instructions: LANGUAGE_INSTRUCTIONS,
        criteria: buildLanguageCriteria(),
      },
    },
  };
}

function readLogitsRow(
  logits: any,
  labelIds: number[],
  keyCount: number,
): { logits: number[]; candidate_mass: number } {
  const dims = logits.dims as number[];
  if (dims.length !== 3 || dims[0] !== 1) {
    throw new Error(`unexpected logits shape ${JSON.stringify(dims)}`);
  }
  const [, positions, vocabulary] = dims;
  const data = logits.data as ArrayLike<number>;
  const offset = (positions - 1) * vocabulary;
  const selectedIds = labelIds.slice(0, keyCount);
  const optionLogits = selectedIds.map((id) => Number(data[offset + id]));

  let selectedMax = -Infinity;
  for (const id of selectedIds) {
    const value = Number(data[offset + id]);
    if (value > selectedMax) selectedMax = value;
  }
  let selectedSum = 0;
  for (const id of selectedIds) {
    selectedSum += Math.exp(Number(data[offset + id]) - selectedMax);
  }
  const selectedLse = selectedMax + Math.log(selectedSum);

  let vocabularyMax = -Infinity;
  for (let index = 0; index < vocabulary; index += 1) {
    const value = Number(data[offset + index]);
    if (value > vocabularyMax) vocabularyMax = value;
  }
  let vocabularySum = 0;
  for (let index = 0; index < vocabulary; index += 1) {
    vocabularySum += Math.exp(Number(data[offset + index]) - vocabularyMax);
  }
  const vocabularyLse = vocabularyMax + Math.log(vocabularySum);
  return {
    logits: optionLogits,
    candidate_mass: Math.exp(selectedLse - vocabularyLse),
  };
}

function labelTokenIds(tokenizer: any, labels: string): number[] {
  const ids: number[] = [];
  for (const label of labels) {
    const encoded = tokenizer.encode(label, { add_special_tokens: false });
    if (!Array.isArray(encoded) || encoded.length !== 1) break;
    ids.push(Number(encoded[0]));
  }
  if (ids.length === 0) {
    throw new Error("tokenizer cannot encode option labels as single tokens");
  }
  return ids;
}

function renderBranchPrompt(
  tokenizer: any,
  request: DecisionRequest,
  state: string,
  branch: OmgBranch,
  labels: string,
): string {
  const question = request.questions[branch.id];
  if (!question) throw new Error(`missing question ${branch.id}`);
  const lines = branch.keys.map((key, index) => {
    const label = labels[index];
    if (!label) {
      throw new Error(
        `question ${branch.id} has more options than single-token labels`,
      );
    }
    const description = question.criteria[key];
    return description ? `${label}: ${key} — ${description}` : `${label}: ${key}`;
  });
  const userText = [
    "State:",
    state,
    "",
    `Question: ${question.instructions}`,
    ...lines,
    "Answer with one letter.",
  ].join("\n");
  const prompt = tokenizer.apply_chat_template(
    [{ role: "user", content: userText }],
    { tokenize: false, add_generation_prompt: true },
  );
  if (typeof prompt !== "string") {
    throw new Error("tokenizer chat template did not return a prompt string");
  }
  return prompt;
}

async function loadOmgCore() {
  const omg = await import("./omg/omg.mjs");
  const wasm = readFileSync(new URL("./omg/omg_bg.wasm", import.meta.url));
  await omg.default({ module_or_path: wasm });
  return omg;
}

async function forwardPrompt(
  model: any,
  tokenizer: any,
  prompt: string,
  labelIds: number[],
  keyCount: number,
  Tensor: any,
) {
  const inputs = tokenizer(prompt, { add_special_tokens: false });
  try {
    let output: any;
    try {
      output = await model.forward({
        ...inputs,
        num_logits_to_keep: new Tensor("int64", [BigInt(1)], []),
      });
    } catch {
      output = await model.forward(inputs);
    }
    try {
      const row = readLogitsRow(output.logits, labelIds, keyCount);
      const tokens = Array.from(inputs.input_ids.dims as number[]).reduce(
        (left, right) => left * right,
        1,
      );
      return { row, tokens };
    } finally {
      for (const value of Object.values(output)) {
        const tensor = value as { dispose?: () => void } | null;
        if (tensor && typeof tensor.dispose === "function") tensor.dispose();
      }
    }
  } finally {
    for (const value of Object.values(inputs)) {
      const tensor = value as { dispose?: () => void } | null;
      if (tensor && typeof tensor.dispose === "function") tensor.dispose();
    }
  }
}

export async function loadTranslationDecisionRuntime(options: {
  modelId?: string;
  device?: string;
  onProgress?: (event: unknown) => void;
} = {}): Promise<TranslationDecisionRuntime> {
  const { modelId, artifact } = getTranslationModelArtifact(options.modelId);
  const [omg, transformers] = await Promise.all([
    loadOmgCore(),
    import("@huggingface/transformers"),
  ]);
  const tokenizer = await transformers.AutoTokenizer.from_pretrained(
    artifact.repo,
    {
      revision: artifact.revision,
      progress_callback: options.onProgress,
    },
  );
  const model = await transformers.AutoModelForCausalLM.from_pretrained(
    artifact.repo,
    {
      revision: artifact.revision,
      dtype: artifact.dtype as any,
      device: (options.device ?? "cpu") as any,
      progress_callback: options.onProgress,
    },
  );

  const omgLabels = omg.labels();
  const ids = labelTokenIds(tokenizer, omgLabels);
  const omgLabelsForBranch = omgLabels.slice(0, ids.length);

  async function evaluateBranches(
    request: DecisionRequest,
    branches: OmgBranch[],
    state: string,
  ) {
    const rows: Array<{ logits: number[]; candidate_mass: number }> = [];
    let tokens = 0;
    for (const branch of branches) {
      const prompt = renderBranchPrompt(
        tokenizer,
        request,
        state,
        branch,
        omgLabelsForBranch,
      );
      const result = await forwardPrompt(
        model,
        tokenizer,
        prompt,
        ids,
        branch.keys.length,
        transformers.Tensor,
      );
      rows.push(result.row);
      tokens += result.tokens;
    }
    return { rows, tokens };
  }

  return {
    modelId,
    artifact,
    labels: omgLabelsForBranch,
    async decide(text, decideOptions = {}) {
      const orders = decideOptions.orders ?? 2;
      const calibrate = decideOptions.calibrate ?? false;
      const temperature = decideOptions.temperature ?? 1;
      const request = buildLanguageDecisionRequest(text, modelId);
      const requestJson = JSON.stringify(request);
      const plan = JSON.parse(
        omg.plan(requestJson, OMG_LAYOUT_JSON, orders, ids.length),
      ) as OmgPlan;

      let baselineRowsJson: string | undefined;
      let baselinePlan: OmgPlan | null = null;
      const contentFree = omg.content_free_state();
      if (calibrate) {
        baselinePlan = JSON.parse(
          omg.plan(
            JSON.stringify({ ...request, state: contentFree }),
            OMG_LAYOUT_JSON,
            orders,
            ids.length,
          ),
        ) as OmgPlan;
      }

      const baseline = baselinePlan
        ? await evaluateBranches(
            { ...request, state: contentFree },
            baselinePlan.branches,
            contentFree,
          )
        : null;
      baselineRowsJson = baseline ? JSON.stringify(baseline.rows) : undefined;
      const main = await evaluateBranches(request, plan.branches, text);

      const second = JSON.parse(
        omg.plan_second(
          requestJson,
          OMG_LAYOUT_JSON,
          orders,
          ids.length,
          JSON.stringify(main.rows),
          temperature,
          baselineRowsJson,
        ),
      ) as OmgPlan & { branches: OmgBranch[] };

      let secondRowsJson: string | undefined;
      let secondBaselineRowsJson: string | undefined;
      let secondTokens = 0;
      let secondBaselineTokens = 0;
      if (second.branches.length > 0) {
        const secondBaseline = baselinePlan
          ? await evaluateBranches(
              { ...request, state: contentFree },
              second.branches,
              contentFree,
            )
          : null;
        secondBaselineRowsJson = secondBaseline
          ? JSON.stringify(secondBaseline.rows)
          : undefined;
        secondBaselineTokens = secondBaseline?.tokens ?? 0;
        const secondMain = await evaluateBranches(
          request,
          second.branches,
          text,
        );
        secondRowsJson = JSON.stringify(secondMain.rows);
        secondTokens = secondMain.tokens;
      }

      const output = JSON.parse(
        omg.answer(
          requestJson,
          OMG_LAYOUT_JSON,
          orders,
          ids.length,
          JSON.stringify(main.rows),
          secondRowsJson,
          temperature,
          modelId,
          main.tokens + secondTokens + (baseline?.tokens ?? 0) + secondBaselineTokens,
          baselineRowsJson,
          secondBaselineRowsJson,
        ),
      ) as OmgAnswerResponse;
      const answer = output.response.answers[QUESTION_ID];
      if (!answer || answer.type !== "choice") {
        throw new Error("OMG runtime did not return a choice answer");
      }
      const probabilities = Object.fromEntries(
        Object.entries(answer.probabilities).map(([key, value]) => [
          key,
          Number(value),
        ]),
      );
      return {
        modelId,
        choice: answer.choice,
        probabilities,
        confidence: Number(answer.confidence),
        englishProbability: probabilities.english ?? 0,
        predictedEnglish: answer.choice === "english",
        candidateMass: output.diagnostics?.candidate_mass ?? {},
        inputTokens:
          output.response.usage?.input_tokens ??
          main.tokens + secondTokens + (baseline?.tokens ?? 0) + secondBaselineTokens,
      };
    },
    async dispose() {
      await model.dispose?.();
    },
  };
}
