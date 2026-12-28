import { Check } from "lucide-react";
import { daysUntil, isAhead, NU8_DAY, SAPLING_PAUSE, type Shown } from "@/lib/saplingPause/status";
import { quiet, strong } from "./styles";
import { formatDay, type SaplingCopy } from "./text";

interface Props {
  copy: SaplingCopy;
  locale: string;
  now: Date;
  stage: Shown;
}

/** What somebody wants to know before reading on: is it decided, how long is left, how much is in there. */
export function Glance({ copy: { status }, locale, now, stage, supply }: Props & { supply: number | null }) {
  const count = (value: number) => new Intl.NumberFormat(`${locale}-u-nu-latn`).format(value);
  const facts = [
    { label: status.label, value: status.stage[stage], more: `${status.checked}: ${formatDay(SAPLING_PAUSE.checked, locale)}` },
    isAhead(now)
      ? { label: status.daysLeft, value: count(daysUntil(SAPLING_PAUSE.pause, now)), more: formatDay(SAPLING_PAUSE.pause, locale) }
      : null,
    supply ? { label: status.stillIn, value: <bdi dir="ltr">{count(supply)} ZEC</bdi>, more: null } : null,
  ].filter((fact) => fact !== null);
  return (
    <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-300 bg-slate-300 imd:grid-cols-[1.4fr_1fr_1.2fr] dark:border-slate-600 dark:bg-slate-600">
      {facts.map(({ label, value, more }, index) => (
        <div key={label} className={`bg-white px-5 py-4 dark:bg-slate-900 ${index === 0 ? "col-span-2 imd:col-span-1" : ""}`}>
          <dt className={`text-sm ${quiet}`}>{label}</dt>
          <dd className={`mt-1 text-xl font-semibold leading-tight tabular-nums ${strong}`}>{value}</dd>
          {more && <dd className={`mt-1 text-sm ${quiet}`}>{more}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Timeline({ copy: { status }, locale, now, stage }: Props) {
  const steps = [
    { day: NU8_DAY, text: status.steps.closed },
    { day: SAPLING_PAUSE.votesEnd, text: status.steps.votes },
    // "would stop" is only right as long as it isn't decided.
    { day: SAPLING_PAUSE.pause, text: stage === "decided" || stage === "paused" ? status.label : status.steps.pause },
    { day: null, text: status.steps.open },
  ];
  return (
    <ol>
      {steps.map(({ day, text }, index) => {
        const over = day !== null && daysUntil(day, now) < 0;
        return (
          <li key={text} className="relative flex gap-4 pb-6 last:pb-0">
            {index < steps.length - 1 && (
              <span aria-hidden="true" className="absolute start-3 top-6.5 bottom-0 w-0.5 bg-slate-300 dark:bg-slate-600" />
            )}
            <span
              aria-hidden="true"
              className={`grid size-6.5 shrink-0 place-items-center rounded-full border-2 ${
                over ? "border-slate-600 bg-slate-600 text-white dark:border-slate-300 dark:bg-slate-300 dark:text-slate-900" : "border-(color:--accent)"
              }`}
            >
              {over && <Check className="size-4" strokeWidth={3} />}
            </span>
            <div className="min-w-0">
              <p className={`text-sm leading-6.5 ${quiet}`}>{day ? <time dateTime={day}>{formatDay(day, locale)}</time> : status.steps.later}</p>
              <p className={`leading-snug font-semibold ${strong}`}>{text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
