import type { ShellLabels } from "@/components/desktop/shell-labels";
import type { DesktopIconKind } from "./app-icon";

export type DesktopSection = {
  id: DesktopIconKind;
  href: string;
  label: keyof ShellLabels;
  dock: boolean;
  matches: (path: string) => boolean;
};

const within = (path: string, base: string): boolean =>
  path === base || path.startsWith(`${base}/`);

export const SECTIONS: readonly DesktopSection[] = [
  {
    id: "home",
    href: "/",
    label: "home",
    dock: true,
    matches: (path) => path === "/",
  },
  {
    id: "start",
    href: "/start-here",
    label: "start",
    dock: true,
    matches: (path) => within(path, "/start-here"),
  },
  {
    id: "wallets",
    href: "/wallets",
    label: "wallets",
    dock: true,
    matches: (path) => within(path, "/wallets"),
  },
  {
    id: "use",
    href: "/using-zcash",
    label: "use",
    dock: true,
    matches: (path) =>
      within(path, "/using-zcash") ||
      within(path, "/privacy-tools") ||
      within(path, "/map"),
  },
  {
    id: "learn",
    href: "/zcash-tech",
    label: "learn",
    dock: true,
    matches: (path) =>
      within(path, "/zcash-tech") ||
      within(path, "/zero-to-zero-knowledge") ||
      within(path, "/glossary-and-faqs") ||
      within(path, "/visualizer"),
  },
  {
    id: "build",
    href: "/developers",
    label: "build",
    dock: true,
    matches: (path) =>
      within(path, "/developers") ||
      within(path, "/guides") ||
      within(path, "/research") ||
      within(path, "/hackathon") ||
      within(path, "/zechub-tutorial"),
  },
  {
    id: "ecosystem",
    href: "/zcash-community",
    label: "ecosystem",
    dock: true,
    matches: (path) =>
      within(path, "/zcash-community") ||
      within(path, "/zcash-organizations") ||
      within(path, "/zcash-global-ambassadors") ||
      within(path, "/zcash-projects") ||
      within(path, "/zcash-evolution"),
  },
  {
    id: "library",
    href: "/sitemap",
    label: "library",
    dock: true,
    matches: (path) => within(path, "/sitemap"),
  },
  {
    id: "network",
    href: "/network",
    label: "network",
    dock: false,
    matches: (path) => within(path, "/network"),
  },
  {
    id: "donate",
    href: "/donation",
    label: "donate",
    dock: false,
    matches: (path) => within(path, "/donation"),
  },
  {
    id: "contribute",
    href: "/contribute",
    label: "contribute",
    dock: false,
    matches: (path) => within(path, "/contribute"),
  },
  {
    id: "settings",
    href: "/privacy",
    label: "settings",
    dock: false,
    matches: (path) => within(path, "/privacy"),
  },
];

export const DOCK_SECTIONS = SECTIONS.filter((section) => section.dock);

export function getActiveSection(pathname: string): DesktopSection | undefined {
  return SECTIONS.find((section) => section.matches(pathname));
}
