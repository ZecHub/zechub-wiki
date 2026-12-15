#!/usr/bin/env tsx
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  getTranslationModelArtifact,
  lockTranslationModel,
  loadTranslationDecisionRuntime,
  readTranslationModelCatalog,
  type TranslationModelDecision,
} from "./lib/translation-model-runtime";

interface Sample {
  id: string;
  locale: string;
  path: string;
  category?: string;
  label: string | number;
  source?: string;
  text: string;
  englishText?: string;
}

interface SampleFile {
  version?: number;
  samples: Sample[];
}

interface BenchmarkRecord {
  id: string;
  locale: string;
  path: string;
  source: string;
  label: number;
  choice: string | null;
  predictedEnglish: boolean | null;
  probabilities?: Record<string, number>;
  confidence?: number;
  error?: string;
}

interface ConfusionMetrics {
  total: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  invalid: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  specificity: number;
  falsePositiveRate: number;
  falseNegativeRate: number;
}

interface ModelResult {
  error?: string;
  seconds?: number;
  records: BenchmarkRecord[];
}

interface MetricsByGroup {
  overall: ConfusionMetrics;
  bySource: Record<string, ConfusionMetrics>;
  byLocale: Record<string, ConfusionMetrics>;
}

interface BenchmarkOptions {
  samples: string;
  models?: string[];
  output?: string;
  maxSamples: number;
  device: string;
  orders: number;
  calibrate: boolean;
  lock: string | null;
  dryRun: boolean;
  help: boolean;
}

const defaultSamplesPath = "/tmp/translation-benchmark-samples.json";
const defaultOutputPath = "/tmp/translation-model-benchmark.json";

const usage = () => {
  console.log(`Usage: yarn benchmark:translation-models [options]

Run the OMG-based translation decision model runtime over samples exported by the
heuristic audit, then compare model accuracy and pairwise decision agreement.

Options:
  --samples <path>       Samples JSON (default: ${defaultSamplesPath})
  --models <ids>         Comma-separated catalog model IDs (default: all)
  --output <path>        JSON report path (default: ${defaultOutputPath})
  --max-samples <n>      Randomly limit samples for a quick run (0 = all)
  --device <name>        Transformers.js device (default: cpu; webgpu in a browser)
  --orders <n>           Ask each choice under N option orders (default: 2)
  --calibrate            Use OMG's content-free baseline calibration
  --lock <model-id>      Update scripts/translation-models.json locked model
  --dry-run              Print sample/model counts without loading a model
  --help                 Show this help

Export samples first:
  yarn audit:translations --export-samples ${defaultSamplesPath}
`);
};

const parsePositiveInt = (value: string | undefined, flag: string, fallback: number) => {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${flag} must be a positive integer`);
  }
  return parsed;
};

const parseNonNegativeInt = (
  value: string | undefined,
  flag: string,
  fallback: number,
) => {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${flag} must be a non-negative integer`);
  }
  return parsed;
};

const parseArgs = (argv: string[]): BenchmarkOptions => {
  const args = new Set(argv);
  const valueAfter = (flag: string) => {
    const index = argv.indexOf(flag);
    return index > -1 ? argv[index + 1] : undefined;
  };
  return {
    samples: resolve(valueAfter("--samples") ?? defaultSamplesPath),
    models: valueAfter("--models")
      ?.split(",")
      .map((model) => model.trim())
      .filter(Boolean),
    output: resolve(valueAfter("--output") ?? defaultOutputPath),
    maxSamples: parseNonNegativeInt(
      valueAfter("--max-samples"),
      "--max-samples",
      0,
    ),
    device: valueAfter("--device") ?? "cpu",
    orders: parsePositiveInt(valueAfter("--orders"), "--orders", 2),
    calibrate: args.has("--calibrate"),
    lock: valueAfter("--lock") ?? null,
    dryRun: args.has("--dry-run"),
    help: args.has("--help") || args.has("-h"),
  };
};

const shuffled = <T>(items: T[], seed = 42) => {
  const copy = [...items];
  let state = seed >>> 0;
  for (let index = copy.length - 1; index > 0; index -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const swapIndex = state % (index + 1);
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
};

const confusionFor = (records: BenchmarkRecord[]): ConfusionMetrics => {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let invalid = 0;
  for (const record of records) {
    if (record.predictedEnglish === null) {
      invalid += 1;
      if (record.label === 1) fn += 1;
      else fp += 1;
      continue;
    }
    if (record.label === 1 && record.predictedEnglish) tp += 1;
    else if (record.label === 1) fn += 1;
    else if (record.predictedEnglish) fp += 1;
    else tn += 1;
  }
  const total = records.length;
  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 =
    precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return {
    total,
    tp,
    fp,
    tn,
    fn,
    invalid,
    accuracy: total === 0 ? 0 : (tp + tn) / total,
    precision,
    recall,
    f1,
    specificity: tn + fp === 0 ? 0 : tn / (tn + fp),
    falsePositiveRate: fp + tn === 0 ? 0 : fp / (fp + tn),
    falseNegativeRate: fn + tp === 0 ? 0 : fn / (fn + tp),
  };
};

const groupedMetrics = (
  records: BenchmarkRecord[],
  key: "source" | "locale",
): Record<string, ConfusionMetrics> => {
  const groups = new Map<string, BenchmarkRecord[]>();
  for (const record of records) {
    const name = String(record[key] ?? "unknown");
    const items = groups.get(name) ?? [];
    items.push(record);
    groups.set(name, items);
  }
  return Object.fromEntries(
    [...groups.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([name, items]) => [name, confusionFor(items)]),
  );
};

const metricsFor = (records: BenchmarkRecord[]): MetricsByGroup => ({
  overall: confusionFor(records),
  bySource: groupedMetrics(records, "source"),
  byLocale: groupedMetrics(records, "locale"),
});

const pairwiseAgreement = (
  recordsByModel: Record<string, BenchmarkRecord[]>,
): Record<string, Record<string, number>> => {
  const modelIds = Object.keys(recordsByModel);
  const matrix: Record<string, Record<string, number>> = {};
  for (const left of modelIds) {
    matrix[left] = {};
    const leftRecords = new Map(
      recordsByModel[left].map((record) => [record.id, record.predictedEnglish]),
    );
    for (const right of modelIds) {
      const rightRecords = new Map(
        recordsByModel[right].map((record) => [record.id, record.predictedEnglish]),
      );
      const common = [...leftRecords.keys()].filter((id) => rightRecords.has(id));
      const agree = common.filter(
        (id) => leftRecords.get(id) === rightRecords.get(id),
      ).length;
      matrix[left][right] = common.length === 0 ? 0 : agree / common.length;
    }
  }
  return matrix;
};

const runModel = async (
  modelId: string,
  samples: Sample[],
  options: BenchmarkOptions,
): Promise<{ result: ModelResult; decisions: Map<string, TranslationModelDecision> }> => {
  const started = performance.now();
  const runtime = await loadTranslationDecisionRuntime({
    modelId,
    device: options.device,
  });
  const records: BenchmarkRecord[] = [];
  const decisions = new Map<string, TranslationModelDecision>();
  try {
    for (let index = 0; index < samples.length; index += 1) {
      const sample = samples[index];
      const label = Number(sample.label) === 1 ? 1 : 0;
      try {
        const decision = await runtime.decide(sample.text, {
          orders: options.orders,
          calibrate: options.calibrate,
        });
        decisions.set(sample.id, decision);
        records.push({
          id: sample.id,
          locale: sample.locale,
          path: sample.path,
          source: sample.source ?? "unknown",
          label,
          choice: decision.choice,
          predictedEnglish: decision.predictedEnglish,
          probabilities: decision.probabilities,
          confidence: decision.confidence,
        });
      } catch (error) {
        records.push({
          id: sample.id,
          locale: sample.locale,
          path: sample.path,
          source: sample.source ?? "unknown",
          label,
          choice: null,
          predictedEnglish: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      if ((index + 1) % 10 === 0 || index + 1 === samples.length) {
        process.stderr.write(
          `  ${modelId}: ${index + 1}/${samples.length}\n`,
        );
      }
    }
  } finally {
    await runtime.dispose();
  }
  return {
    result: { records, seconds: (performance.now() - started) / 1000 },
    decisions,
  };
};

const main = async () => {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    usage();
    return;
  }
  if (!existsSync(options.samples)) {
    throw new Error(
      `${options.samples} does not exist; run \`yarn audit:translations --export-samples <path>\` first`,
    );
  }
  const data = JSON.parse(readFileSync(options.samples, "utf8")) as SampleFile;
  let samples = data.samples ?? [];
  if (options.maxSamples > 0 && options.maxSamples < samples.length) {
    samples = shuffled(samples).slice(0, options.maxSamples);
  }
  const locales = [...new Set(samples.map((sample) => sample.locale))].sort();
  const catalog = readTranslationModelCatalog();
  const modelIds = options.models?.length
    ? options.models
    : Object.keys(catalog.models);
  for (const modelId of modelIds) getTranslationModelArtifact(modelId);

  console.log(`Samples: ${samples.length}`);
  console.log(`Labeled locales: ${locales.join(", ")}`);
  console.log(`Models: ${modelIds.length}`);
  for (const modelId of modelIds) {
    const artifact = catalog.models[modelId];
    console.log(`  - ${modelId} (${artifact.label})`);
  }
  if (options.dryRun) return;

  const results: {
    version: number;
    samples: string;
    input: string;
    models: Record<string, ModelResult>;
    metrics: Record<string, MetricsByGroup | { error: string }>;
    pairwiseAgreement: Record<string, Record<string, number>>;
  } = {
    version: 3,
    samples: options.samples,
    input: "raw",
    models: {},
    metrics: {},
    pairwiseAgreement: {},
  };

  for (const modelId of modelIds) {
    console.log(`\nLoading ${modelId}`);
    try {
      const { result } = await runModel(modelId, samples, options);
      results.models[modelId] = result;
      results.metrics[modelId] = metricsFor(result.records);
      const overall = results.metrics[modelId] as MetricsByGroup;
      console.log(
        `${modelId}: accuracy ${overall.overall.accuracy.toFixed(3)} ` +
          `F1 ${overall.overall.f1.toFixed(3)} in ${result.seconds?.toFixed(1)}s`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`ERROR ${modelId}: ${message}`);
      results.models[modelId] = { error: message, records: [] };
      results.metrics[modelId] = { error: message };
    }
  }

  const recordsByModel: Record<string, BenchmarkRecord[]> = {};
  for (const modelId of modelIds) {
    const payload = results.models[modelId];
    if (payload && payload.records.length > 0) {
      recordsByModel[modelId] = payload.records;
    }
  }
  results.pairwiseAgreement = pairwiseAgreement(recordsByModel);

  mkdirSync(dirname(options.output!), { recursive: true });
  writeFileSync(options.output!, `${JSON.stringify(results, null, 2)}\n`);

  console.log("\nOverall");
  console.log(
    "model                          acc    prec   recall     f1   loc-FP  eng-FN  invalid  sec",
  );
  let best: { modelId: string; accuracy: number; f1: number } | null = null;
  for (const modelId of modelIds) {
    const metrics = results.metrics[modelId];
    if (!metrics || "error" in metrics) {
      console.log(`${modelId.padEnd(30)} ERROR`);
      continue;
    }
    const overall = metrics.overall;
    const seconds = results.models[modelId]?.seconds ?? 0;
    console.log(
      `${modelId.padEnd(30)} ${overall.accuracy.toFixed(3)} ` +
        `${overall.precision.toFixed(3)} ${overall.recall.toFixed(3)} ` +
        `${overall.f1.toFixed(3)} ${String(overall.fp).padStart(8)} ` +
        `${String(overall.fn).padStart(7)} ${String(overall.invalid).padStart(8)} ` +
        `${seconds.toFixed(1)}`,
    );
    if (
      !best ||
      overall.f1 > best.f1 ||
      (overall.f1 === best.f1 && overall.accuracy > best.accuracy)
    ) {
      best = { modelId, accuracy: overall.accuracy, f1: overall.f1 };
    }
  }

  console.log("\nBy source");
  for (const modelId of modelIds) {
    const metrics = results.metrics[modelId];
    if (!metrics || "error" in metrics) continue;
    console.log(`\n${modelId}`);
    for (const [source, sourceMetrics] of Object.entries(metrics.bySource)) {
      console.log(
        `  ${source.padEnd(15)} n=${String(sourceMetrics.total).padEnd(4)} ` +
          `acc=${sourceMetrics.accuracy.toFixed(3)} ` +
          `fp=${String(sourceMetrics.fp).padEnd(3)} fn=${sourceMetrics.fn}`,
      );
    }
  }

  console.log("\nBy locale");
  for (const modelId of modelIds) {
    const metrics = results.metrics[modelId];
    if (!metrics || "error" in metrics) continue;
    console.log(`\n${modelId}`);
    for (const [locale, localeMetrics] of Object.entries(metrics.byLocale)) {
      const gaps = localeMetrics.tp + localeMetrics.fn;
      const localized = localeMetrics.fp + localeMetrics.tn;
      console.log(
        `  ${locale.padEnd(6)} n=${String(localeMetrics.total).padEnd(4)} ` +
          `acc=${localeMetrics.accuracy.toFixed(3)} ` +
          `gaps=${String(localeMetrics.tp).padStart(2)}/${String(gaps).padEnd(2)} ` +
          `missed=${String(localeMetrics.fn).padStart(2)} ` +
          `loc-FP=${String(localeMetrics.fp).padStart(2)}/${String(localized).padEnd(2)}`,
      );
    }
  }

  if (Object.keys(results.pairwiseAgreement).length > 0) {
    console.log("\nPairwise agreement (binary English decision)");
    for (const [left, row] of Object.entries(results.pairwiseAgreement)) {
      console.log(`\n${left}`);
      for (const [right, agreement] of Object.entries(row)) {
        console.log(`  ${right.padEnd(30)} ${agreement.toFixed(3)}`);
      }
    }
  }

  if (best) console.log(`\nBest evaluated model: ${best.modelId}`);
  if (options.lock) {
    lockTranslationModel(options.lock);
    console.log(`Locked model in scripts/translation-models.json: ${options.lock}`);
  }
  console.log(`\nWrote ${options.output}`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
