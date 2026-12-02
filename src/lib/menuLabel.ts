import { getSideMenuLabel } from "@/lib/sideMenuLabel";

// Display label of a menu item. `item` is the item path minus ".md" (e.g. "site/guides/Foo"); the manifest is keyed
// by the site-relative path with ".md". Fallback order: localized manifest -> English manifest -> filename-derived name.
export function menuLabelFor(
  item: string,
  titles: Record<string, string> = {},
  enTitles: Record<string, string> = {},
): string {
  return getSideMenuLabel(item, titles, enTitles);
}
