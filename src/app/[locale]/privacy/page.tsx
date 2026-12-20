import { Metadata } from "next";
import { genMetadata, getBanner } from "@/lib/helpers";
import { buildAlternatesAllLocales } from "@/lib/localeCoverage";
import { routing } from "@/i18n/routing";
import { PrivacyBody } from "./PrivacyBody";

// Localized via the `privacy` namespace in dictionaries/*.json (all locales),
// English inline as fallback. This page states the *current* observable
// behaviour of the site; keep the English source and the dictionaries in sync
// when the observer surface changes (embeds, the AI assistant, hosting).

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const localePrefix =
    locale && locale !== routing.defaultLocale ? `/${locale}` : "";

  return genMetadata({
    title: "Privacy Policy & Tracking Statement | ZecHub",
    description:
      "No analytics, no ad networks, no tracking cookies, no fingerprinting.",
    url: `https://zechub.wiki${localePrefix}/privacy`,
    image: getBanner("privacy-tools") || "/content-banners/bannerprivacy.jpg",
    locale,
    alternates: buildAlternatesAllLocales("/privacy", locale),
  });
}

export default function PrivacyPage() {
  return <PrivacyBody />;
}
