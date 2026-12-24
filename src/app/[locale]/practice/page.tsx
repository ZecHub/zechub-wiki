import type { Metadata } from "next";
import PracticeWallet from "@/components/Practice/PracticeWallet";
import { inEnglishWhereMissing, type PracticeCopy } from "@/components/Practice/text";
import { routing } from "@/i18n/routing";
import { getDictionary } from "@/lib/getDictionary";
import { genMetadata } from "@/lib/helpers";
import { buildAlternatesAllLocales } from "@/lib/localeCoverage";

type Props = { params: Promise<{ locale: string }> };

async function getCopy({ params }: Props): Promise<PracticeCopy> {
  const { locale } = await params;
  const [english, own] = await Promise.all([getDictionary(routing.defaultLocale), getDictionary(locale)]);
  return inEnglishWhereMissing(english.practice as PracticeCopy, own.practice);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const { title, intro } = await getCopy(props);
  return genMetadata({
    title: `${title} | ZecHub`,
    description: intro,
    url: `https://zechub.wiki${locale === routing.defaultLocale ? "" : `/${locale}`}/practice`,
    image: "/content-banners/practicewallet.png",
    locale,
    alternates: buildAlternatesAllLocales("/practice", locale),
  });
}

export default async function PracticePage(props: Props) {
  const copy = await getCopy(props);
  return (
    <div className="practice mx-auto w-full min-w-0 max-w-6xl text-pretty px-5 pb-24 pt-10 imd:px-8 imd:pt-14 [&:lang(ko)]:break-keep">
      <h1 className="text-balance text-4xl font-semibold tracking-tight text-slate-950 dark:text-white imd:text-5xl">{copy.title}</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-800 dark:text-slate-100">{copy.intro}</p>
      <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-300">{copy.safe}</p>
      <PracticeWallet copy={copy} />
    </div>
  );
}
