#!/usr/bin/env python3
"""Benchmark lightweight language-ID models against exported audit samples.

This is an offline benchmark harness for the translation audit. It compares
small local decision models on the same labeled sample set and reports
accuracy plus pairwise decision drift. It is intentionally separate from the
dependency-free TypeScript audit so the default path stays offline and cheap.

Requires Apple Silicon with MLX:

    python3 -m venv /tmp/translation-bench-venv
    /tmp/translation-bench-venv/bin/pip install mlx-lm
    /tmp/translation-bench-venv/bin/python scripts/benchmark-translation-models.py \
      --samples /tmp/translation-benchmark-samples.json

Export samples first:

    yarn audit:translations --export-samples /tmp/translation-benchmark-samples.json
"""

from __future__ import annotations

import argparse
import gc
import json
import random
import re
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

DEFAULT_MODELS = [
    "LiquidAI/LFM2.5-1.2B-Instruct-MLX-4bit",
    "LiquidAI/LFM2.5-350M-MLX-4bit",
    "mlx-community/Qwen2.5-0.5B-Instruct-4bit",
    "mlx-community/Qwen2.5-1.5B-Instruct-4bit",
    "mlx-community/SmolLM2-360M-Instruct",
    "mlx-community/Llama-3.2-1B-Instruct-4bit",
    "fasttext-lid176",
    "lingua",
    "langdetect",
]

CLASSIFIER_MODELS = {"fasttext-lid176", "lingua", "langdetect"}

SYSTEM_PROMPT = """You are a language identification model. Identify the main natural language of the text. Answer with only the language name. Do not explain.

Examples:
Text: The wallet supports private payments.
Language: English

Text: Die Wallet unterstützt private Zahlungen.
Language: German

Text: Zcash ウォレットは送金をサポートします。
Language: Japanese
"""

LANGUAGE_ALIASES = {
    "english": "en",
    "german": "de",
    "deutsch": "de",
    "french": "fr",
    "francais": "fr",
    "français": "fr",
    "spanish": "es",
    "espanol": "es",
    "español": "es",
    "italian": "it",
    "portuguese": "pt",
    "portugues": "pt",
    "português": "pt",
    "russian": "ru",
    "ukrainian": "uk",
    "greek": "el",
    "arabic": "ar",
    "persian": "fa",
    "farsi": "fa",
    "hindi": "hi",
    "japanese": "ja",
    "korean": "ko",
    "chinese": "zh",
    "mandarin": "zh",
    "turkish": "tr",
    "swahili": "sw",
    "indonesian": "id",
    "yoruba": "yo",
    "igbo": "ig",
    "hausa": "ha",
    "akan": "ak",
    "ewe": "ee",
}


def parse_language(text: str) -> str | None:
    value = text.strip().lower()
    if not value:
        return None

    for alias, code in sorted(
        LANGUAGE_ALIASES.items(), key=lambda item: len(item[0]), reverse=True
    ):
        if re.search(rf"\b{re.escape(alias)}\b", value):
            return code

    code_match = re.search(
        r"\b(en|de|fr|es|it|pt|ru|uk|el|ar|fa|hi|ja|ko|zh|tr|sw|id|yo|ig|ha|ak|ee)\b",
        value,
    )
    return code_match.group(1) if code_match else None


def clean_for_model(text: str) -> str:
    value = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    value = re.sub(r"https?://\S+", " ", value)
    value = re.sub(
        r"^\s*\*{1,2}[^*\n]{1,100}\*{1,2}\s*[–—-]?\s*",
        "",
        value,
    )
    value = re.sub(r"[*_`>#]+", " ", value)
    value = re.sub(r"\s+", " ", value).strip()
    return value or text


def prepare_text(text: str, input_mode: str) -> str:
    return text if input_mode == "raw" else clean_for_model(text)


def build_prompt(tokenizer: Any, text: str, fewshot: bool) -> str:
    system = SYSTEM_PROMPT if fewshot else (
        "You are a language identification model. Identify the main natural "
        "language of the text. Answer with only the language name. Do not explain."
    )
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": f"Text: {text}\nLanguage:"},
    ]
    if getattr(tokenizer, "chat_template", None):
        return tokenizer.apply_chat_template(
            messages, add_generation_prompt=True, tokenize=False
        )
    return f"{system}\n\nText: {text}\nLanguage:"


def confusion_for(records: list[dict[str, Any]]) -> dict[str, Any]:
    tp = fp = tn = fn = invalid = 0
    for record in records:
        label = record["label"]
        predicted = record["predictedEnglish"]
        if predicted is None:
            invalid += 1
            if label == 1:
                fn += 1
            else:
                fp += 1
            continue
        if label == 1 and predicted:
            tp += 1
        elif label == 1:
            fn += 1
        elif predicted:
            fp += 1
        else:
            tn += 1

    total = len(records)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = (
        2 * precision * recall / (precision + recall)
        if precision + recall
        else 0.0
    )
    return {
        "total": total,
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "invalid": invalid,
        "accuracy": (tp + tn) / total if total else 0.0,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "specificity": tn / (tn + fp) if tn + fp else 0.0,
        "falsePositiveRate": fp / (fp + tn) if fp + tn else 0.0,
        "falseNegativeRate": fn / (fn + tp) if fn + tp else 0.0,
    }


def grouped_metrics(
    records: list[dict[str, Any]], key: str
) -> dict[str, dict[str, Any]]:
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for record in records:
        groups[str(record.get(key, "unknown"))].append(record)
    return {
        name: confusion_for(items)
        for name, items in sorted(groups.items())
    }


def pairwise_agreement(
    records_by_model: dict[str, list[dict[str, Any]]]
) -> dict[str, Any]:
    model_ids = list(records_by_model)
    matrix: dict[str, dict[str, float]] = {
        left: {} for left in model_ids
    }
    for left in model_ids:
        left_records = {
            record["id"]: record["predictedEnglish"]
            for record in records_by_model[left]
        }
        for right in model_ids:
            right_records = {
                record["id"]: record["predictedEnglish"]
                for record in records_by_model[right]
            }
            common = sorted(set(left_records) & set(right_records))
            agree = sum(
                1
                for sample_id in common
                if left_records[sample_id] == right_records[sample_id]
            )
            matrix[left][right] = agree / len(common) if common else 0.0
    return matrix


def load_mlx() -> tuple[Any, Any, Any]:
    from mlx_lm import generate, load
    from mlx_lm.sample_utils import make_sampler
    import mlx.core as mx

    return generate, load, make_sampler, mx


def run_classifier(
    model_id: str,
    samples: list[dict[str, Any]],
    input_mode: str,
) -> tuple[list[dict[str, Any]], float]:
    started = time.monotonic()
    print(f"\nLoading {model_id}", flush=True)
    detector = None
    if model_id == "fasttext-lid176":
        from ftlangdetect import detect as detect_fasttext

        def classify(text: str) -> str | None:
            return detect_fasttext(text, low_memory=True).get("lang")
    elif model_id == "lingua":
        from lingua import LanguageDetectorBuilder

        detector = LanguageDetectorBuilder.from_all_languages().build()

        def classify(text: str) -> str | None:
            language = detector.detect_language_of(text)
            return (
                language.iso_code_639_1.name.lower()
                if language is not None
                else None
            )
    elif model_id == "langdetect":
        from langdetect import DetectorFactory, detect as detect_langdetect

        DetectorFactory.seed = 0

        def classify(text: str) -> str | None:
            return detect_langdetect(text)
    else:
        raise ValueError(f"unknown classifier model {model_id}")

    print(f"Loaded {model_id}", flush=True)
    records: list[dict[str, Any]] = []
    for index, sample in enumerate(samples, start=1):
        prompt_text = prepare_text(sample["text"], input_mode)
        try:
            code = classify(prompt_text)
            output = code or ""
            error = None
        except Exception as exc:  # noqa: BLE001 - keep the matrix going
            code = None
            output = ""
            error = f"{type(exc).__name__}: {exc}"
        records.append(
            {
                "id": sample["id"],
                "locale": sample["locale"],
                "path": sample["path"],
                "source": sample["source"],
                "label": int(sample["label"]),
                "text": sample["text"],
                "promptText": prompt_text,
                "output": output,
                "language": code,
                "predictedEnglish": None if code is None else code == "en",
                "error": error,
            }
        )
        if index % 25 == 0 or index == len(samples):
            elapsed = time.monotonic() - started
            rate = index / elapsed if elapsed else 0.0
            print(
                f"  {model_id}: {index}/{len(samples)} "
                f"({rate:.1f} samples/s)",
                flush=True,
            )
    return records, time.monotonic() - started


def run_any_model(
    model_id: str,
    samples: list[dict[str, Any]],
    max_tokens: int,
    fewshot: bool,
    input_mode: str,
) -> tuple[list[dict[str, Any]], float]:
    if model_id in CLASSIFIER_MODELS:
        return run_classifier(model_id, samples, input_mode)
    return run_model(model_id, samples, max_tokens, fewshot, input_mode)


def run_model(
    model_id: str,
    samples: list[dict[str, Any]],
    max_tokens: int,
    fewshot: bool,
    input_mode: str,
) -> tuple[list[dict[str, Any]], float]:
    generate, load, make_sampler, mx = load_mlx()
    started = time.monotonic()
    print(f"\nLoading {model_id}", flush=True)
    model, tokenizer = load(model_id)
    sampler = make_sampler(temp=0.0)
    print(f"Loaded {model_id}", flush=True)

    records: list[dict[str, Any]] = []
    try:
        for index, sample in enumerate(samples, start=1):
            prompt_text = prepare_text(sample["text"], input_mode)
            prompt = build_prompt(tokenizer, prompt_text, fewshot)
            output = generate(
                model,
                tokenizer,
                prompt=prompt,
                max_tokens=max_tokens,
                sampler=sampler,
                verbose=False,
            )
            code = parse_language(output)
            records.append(
                {
                    "id": sample["id"],
                    "locale": sample["locale"],
                    "path": sample["path"],
                    "source": sample["source"],
                    "label": int(sample["label"]),
                    "text": sample["text"],
                    "promptText": prompt_text,
                    "output": output.strip(),
                    "language": code,
                    "predictedEnglish": None if code is None else code == "en",
                }
            )
            if index % 10 == 0 or index == len(samples):
                elapsed = time.monotonic() - started
                rate = index / elapsed if elapsed else 0.0
                print(
                    f"  {model_id}: {index}/{len(samples)} "
                    f"({rate:.1f} samples/s)",
                    flush=True,
                )
    finally:
        del model
        del tokenizer
        gc.collect()
        mx.clear_cache()
    return records, time.monotonic() - started


def write_output(
    output_path: Path,
    samples_path: Path,
    model_ids: list[str],
    results: dict[str, Any],
) -> None:
    payload = {
        "version": 1,
        "samples": str(samples_path),
        "input": results.get("input", "raw"),
        "models": results["models"],
        "metrics": results["metrics"],
        "pairwiseAgreement": results["pairwiseAgreement"],
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--samples",
        default="/tmp/translation-benchmark-samples.json",
        help="JSON exported by `yarn audit:translations --export-samples`.",
    )
    parser.add_argument(
        "--models",
        default=",".join(DEFAULT_MODELS),
        help="Comma-separated Hugging Face MLX model IDs.",
    )
    parser.add_argument(
        "--output",
        default="/tmp/translation-model-benchmark.json",
        help="JSON benchmark output path.",
    )
    parser.add_argument(
        "--max-samples",
        type=int,
        default=0,
        help="Randomly limit samples for a quick run (0 = all).",
    )
    parser.add_argument(
        "--max-tokens",
        type=int,
        default=8,
        help="Generation limit per sample.",
    )
    parser.add_argument(
        "--input",
        choices=["raw", "cleaned"],
        default="raw",
        help="Use raw dictionary text or strip the leading bold label (default: raw).",
    )
    parser.add_argument(
        "--no-fewshot",
        action="store_true",
        help="Use a zero-shot prompt instead of the few-shot examples.",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Reuse model results already present in --output.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print sample/model counts without loading a model.",
    )
    args = parser.parse_args()

    samples_path = Path(args.samples).expanduser()
    if not samples_path.exists():
        raise SystemExit(
            f"{samples_path} does not exist; run "
            "`yarn audit:translations --export-samples <path>` first"
        )
    data = json.loads(samples_path.read_text(encoding="utf-8"))
    samples = data["samples"]
    if args.max_samples and args.max_samples < len(samples):
        random.Random(42).shuffle(samples)
        samples = samples[: args.max_samples]

    model_ids = [model.strip() for model in args.models.split(",") if model.strip()]
    print(
        f"Samples: {len(samples)} "
        f"({Counter(sample['source'] for sample in samples)})",
        flush=True,
    )
    print(f"Input: {args.input}", flush=True)
    print(f"Models: {len(model_ids)}", flush=True)
    for model_id in model_ids:
        print(f"  - {model_id}", flush=True)

    if args.dry_run:
        return

    output_path = Path(args.output).expanduser()
    existing: dict[str, Any] = {}
    if args.resume and output_path.exists():
        existing = json.loads(output_path.read_text(encoding="utf-8"))

    results: dict[str, Any] = {
        "input": args.input,
        "models": dict(existing.get("models", {})),
        "metrics": dict(existing.get("metrics", {})),
        "pairwiseAgreement": {},
    }

    for model_id in model_ids:
        if args.resume and model_id in results["models"]:
            print(f"\nSkipping {model_id} (already in {output_path})", flush=True)
            continue
        try:
            records, elapsed = run_any_model(
                model_id,
                samples,
                args.max_tokens,
                not args.no_fewshot,
                args.input,
            )
        except Exception as error:  # noqa: BLE001 - report and continue the matrix
            message = f"{type(error).__name__}: {error}"
            print(f"ERROR {model_id}: {message}", flush=True)
            results["models"][model_id] = {"error": message, "records": []}
            results["metrics"][model_id] = {"error": message}
            write_output(output_path, samples_path, model_ids, results)
            continue

        results["models"][model_id] = {
            "seconds": elapsed,
            "records": records,
        }
        results["metrics"][model_id] = {
            "overall": confusion_for(records),
            "bySource": grouped_metrics(records, "source"),
            "byLocale": grouped_metrics(records, "locale"),
        }
        write_output(output_path, samples_path, model_ids, results)

    records_by_model = {
        model_id: payload["records"]
        for model_id, payload in results["models"].items()
        if payload.get("records")
    }
    results["pairwiseAgreement"] = pairwise_agreement(records_by_model)
    write_output(output_path, samples_path, model_ids, results)

    print("\nOverall")
    print(
        "model                                      acc    prec   recall    f1   loc-FP  eng-FN  invalid  sec"
    )
    for model_id in model_ids:
        metrics = results["metrics"].get(model_id, {})
        if "error" in metrics:
            print(f"{model_id:<42} ERROR {metrics['error']}")
            continue
        overall = metrics["overall"]
        seconds = results["models"][model_id]["seconds"]
        print(
            f"{model_id:<42} "
            f"{overall['accuracy']:.3f} "
            f"{overall['precision']:.3f} "
            f"{overall['recall']:.3f} "
            f"{overall['f1']:.3f} "
            f"{overall['fp']:>7} "
            f"{overall['fn']:>7} "
            f"{overall['invalid']:>7} "
            f"{seconds:.1f}"
        )

    print("\nBy source")
    for model_id in model_ids:
        metrics = results["metrics"].get(model_id, {})
        if "error" in metrics:
            continue
        print(f"\n{model_id}")
        for source, source_metrics in metrics["bySource"].items():
            print(
                f"  {source:<15} n={source_metrics['total']:<4} "
                f"acc={source_metrics['accuracy']:.3f} "
                f"fp={source_metrics['fp']:<3} fn={source_metrics['fn']:<3}"
            )

    if results["pairwiseAgreement"]:
        print("\nPairwise agreement (binary English decision)")
        for left, row in results["pairwiseAgreement"].items():
            print(f"\n{left}")
            for right, agreement in row.items():
                print(f"  {right:<42} {agreement:.3f}")

    print(f"\nWrote {output_path}", flush=True)


if __name__ == "__main__":
    main()
