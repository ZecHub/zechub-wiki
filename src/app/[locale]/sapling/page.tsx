import type { Metadata } from "next";
import { CalendarPlus, ShieldAlert } from "lucide-react";
import SaplingCheck from "@/components/SaplingPause/SaplingCheck";
import { Glance, Timeline } from "@/components/SaplingPause/Standing";
import { accent, heading, link, quiet, strong, text, TONE } from "@/components/SaplingPause/styles";
import { getSaplingCopy, leadOf } from "@/components/SaplingPause/text";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { genMetadata } from "@/lib/helpers";
import { buildAlternatesAllLocales } from "@/lib/localeCoverage";
import { daysUntil, isAhead, reminderDay, SAPLING_LINKS, SOURCES, stageOn } from "@/lib/saplingPause/status";
import { saplingSupply } from "@/lib/saplingPause/supply";

type Props = { params: Promise<{ locale: string }> };

/** The days left are counted when somebody opens the page, not when it is built. */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const copy = await getSaplingCopy(locale);
  return genMetadata({
    title: `${copy.title} | ZecHub`,
    description: leadOf(copy, stageOn(new Date())),
    url: `https://zechub.wiki${locale === routing.defaultLocale ? "" : `/${locale}`}/sapling`,
    locale,
    alternates: buildAlternatesAllLocales("/sapling", locale),
  });
}

export default async function SaplingPage({ params }: Props) {
  const { locale } = await params;
  const [copy, supply] = await Promise.all([getSaplingCopy(locale), saplingSupply()]);
  const now = new Date();
  const stage = stageOn(now);
  const { status, pause, moving, reasons, scams } = copy;
  const ahead = isAhead(now);
  return (
    <div className={`mx-auto w-full min-w-0 max-w-6xl px-5 pb-24 pt-10 text-pretty imd:px-8 imd:pt-14 [&:lang(ko)]:break-keep ${accent}`}>
      <h1 className={`text-4xl font-semibold tracking-tight text-balance imd:text-5xl ${strong}`}>{copy.title}</h1>
      <p className={`mt-4 max-w-[62ch] text-lg leading-relaxed ${text}`}>{leadOf(copy, stage)}</p>
      {ahead && stage !== "decided" && <p className={`mt-2 max-w-[62ch] text-lg leading-relaxed font-semibold ${strong}`}>{status.safe}</p>}
      {locale !== routing.defaultLocale && (
        <p className={`mt-3 text-sm ${quiet}`}>
          {copy.translated} <Link href="/sapling" locale={routing.defaultLocale} hrefLang="en" className={link}>{copy.english}</Link>
        </p>
      )}
      <Glance copy={copy} locale={locale} now={now} stage={stage} supply={supply} />

      <section className="mt-14" aria-labelledby="question">
        <h2 id="question" className={heading}>{copy.question}</h2>
        <SaplingCheck copy={copy} stage={stage} ahead={ahead} />
      </section>

      <section className="mt-16 grid gap-x-16 gap-y-8 lg:grid-cols-2" aria-labelledby="status">
        <div>
          <h2 id="status" className={heading}>{status.heading}</h2>
          {stage === "proposed" && <p className={`mt-4 max-w-[62ch] leading-relaxed ${text}`}>{status.text.proposed}</p>}
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
            <li><a href={SAPLING_LINKS.proposal} target="_blank" rel="noopener noreferrer" className={link}>{status.proposal}</a></li>
            <li><a href={SAPLING_LINKS.votes} target="_blank" rel="noopener noreferrer" className={link}>{status.votes}</a></li>
            {ahead && daysUntil(reminderDay(), now) > 0 && (
              <li>
                <a href={`/api/sapling-reminder?locale=${locale}`} className={link}>
                  <CalendarPlus aria-hidden="true" className="me-1.5 inline size-5 align-[-0.25em]" />
                  {status.remind}
                </a>
              </li>
            )}
          </ul>
        </div>
        {(ahead || stage === "paused") && <Timeline copy={copy} locale={locale} now={now} stage={stage} />}
      </section>

      <div className="mt-16 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        {[{ id: "pause", ...pause }, { id: "moving", ...moving }].map(({ id, heading: title, points }) => (
          <section key={id} aria-labelledby={id}>
            <h2 id={id} className={heading}>{title}</h2>
            <ul className={`mt-4 max-w-[62ch] list-disc space-y-2.5 ps-5 leading-relaxed marker:text-(color:--accent) ${text}`}>
              {points.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-16" aria-labelledby="reasons">
        <h2 id="reasons" className={heading}>{reasons.heading}</h2>
        <div className="mt-4 grid gap-x-16 gap-y-6 lg:grid-cols-2">
          {([[reasons.forTitle, reasons.for], [reasons.againstTitle, reasons.against]] as const).map(([title, reason]) => (
            <div key={title}>
              <h3 className={`text-lg font-semibold ${strong}`}>{title}</h3>
              <p className={`mt-1.5 max-w-[62ch] leading-relaxed ${text}`}>{reason}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 flex gap-4 rounded-2xl bg-slate-100 p-5 imd:p-7 dark:bg-slate-800/60" aria-labelledby="scams">
        <ShieldAlert aria-hidden="true" className={`mt-0.5 size-7 shrink-0 ${TONE.act}`} />
        <div className="min-w-0">
          <h2 id="scams" className={heading}>{scams.heading}</h2>
          <p className={`mt-2 max-w-[68ch] leading-relaxed ${text}`}>{scams.text}</p>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="sources">
        <h2 id="sources" className={`text-lg font-semibold ${strong}`}>{copy.sources}</h2>
        <ul lang="en" className="mt-3 space-y-2.5">
          {SOURCES.map(({ title, href }) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noopener noreferrer" className={`leading-relaxed ${link}`}>{title}</a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
