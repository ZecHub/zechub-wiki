import { getName } from "@/lib/helpers";

// Two Start Here pages are headed "Zcash Basics" in the content repo (a copied title), so the manifest lists three
// entries with that name. Give the other two their own names.
// Trail items in the ordered "Network Upgrades" group are labelled by upgrade name only (NU7, NU6.1, ...) —
// NU8's content H1 is "NU8, Explained Simply", which would break that pattern.
const SHORT_TRAIL_LABELS: Record<string, string> = {
  "Zcash_Tech/NU8.md": "NU8",
};

const DUPLICATE_BASICS_TITLES: Record<string, string> = {
  zec_use_cases: "ZEC Use Cases",
  zcash_monetary_policy: "Zcash Monetary Policy",
};

// Display label of a menu item. `item` is the item path minus ".md" (e.g. "site/guides/Foo"); the manifest is keyed
// by the site-relative path with ".md". Fallback order: localized manifest -> English manifest -> filename-derived name.
export function menuLabelFor(
  item: string,
  titles: Record<string, string> = {},
  enTitles: Record<string, string> = {},
): string {
  const key = item.replace(/^site\//, "") + ".md";
  const titled = SHORT_TRAIL_LABELS[key] ?? titles[key] ?? enTitles[key];
  const fromFile = getName(item);
  if (!titled || titled.trim().toLowerCase() === "zcash basics") {
    const base = (key.split("/").pop() ?? "").toLowerCase().replace(/-/g, "_").replace(/\.md$/, "");
    const fix = DUPLICATE_BASICS_TITLES[base];
    if (fix) return fix;
  }
  // A real translation is kept at any length: the filename label is English, so it would put English on a
  // localized page.
  const localized = titles[key]?.trim();
  if (!SHORT_TRAIL_LABELS[key] && localized && localized !== enTitles[key]?.trim()) return localized;
  // English and untranslated manifest titles are often the page H1 and wrap the sidebar, so prefer the short
  // filename label when the title is much longer.
  if (titled && titled.length <= 36) return titled;
  return fromFile;
}
