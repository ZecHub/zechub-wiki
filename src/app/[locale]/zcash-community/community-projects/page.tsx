import Client from "./ClientPage";
import { genMetadata, getBanner } from "@/lib/helpers";
import { getDictionary } from "@/lib/getDictionary";
import { Metadata } from "next";
import { parseCommunityProjects } from "@/lib/parseCommunityProjects";
import { attachImages } from "@/lib/communityProjectImages";
import { buildAlternatesAllLocales } from "@/lib/localeCoverage";
import { routing } from "@/i18n/routing";

type Dictionary = {
  pages?: {
    zcashCommunity?: {
      communityProjects?: {
        title?: string;
        description?: string;
      };
    };
  };
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = (await getDictionary(locale).catch(() => ({}))) as Dictionary;
  const cp = dict.pages?.zcashCommunity?.communityProjects;
  const localePrefix =
    locale && locale !== routing.defaultLocale ? `/${locale}` : "";

  const title = cp?.title
    ? `${cp.title} | ZecHub`
    : "Zcash Community Projects & Initiatives | ZecHub";

  const description =
    cp?.description ??
    "Discover open-source community projects, educational initiatives, apps, and tools built by the global Zcash community.";

  return genMetadata({
    title,
    description,
    url: `https://zechub.wiki${localePrefix}/zcash-community/community-projects`,
    image: getBanner("zcash-community") || "/content-banners/bannercommunity.jpg",
    locale,
    alternates: buildAlternatesAllLocales("/zcash-community/community-projects", locale),
  });
}

const SOURCE_URL =
  "https://raw.githubusercontent.com/ZecHub/zechub/main/site/Zcash_Community/Community_Projects.md";

// Keep Next's fetch cache here: its key does not change when the content repo
// gets a new commit, so a saved copy still serves if GitHub fails right after a
// push. The catch only matters when there is no saved copy, where a network
// failure would otherwise fail the whole page.
async function getMarkdown(): Promise<string> {
  try {
    const res = await fetch(SOURCE_URL, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
    return await res.text();
  } catch (err) {
    console.error("[community-projects] could not load the source:", err);
    return "";
  }
}

export default async function Page() {
  const md = await getMarkdown();
  const projects = attachImages(parseCommunityProjects(md));

  return <Client projects={projects} />;
}
