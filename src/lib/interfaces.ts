import type { Searcher } from "@/types";

export const INTERFACE_KEY = "zechub-interface";
export const DATA_ATTRIBUTE = "data-interface";
export const ROUTE_TYPE_ATTRIBUTE = "data-route-type";
export const INTERFACE_CONTRACT_VERSION = 1;

export type InterfaceKind = "skin" | "shell" | "destination";
export type ShellId = "desktop";

export type RouteType =
  | "home"
  | "static"
  | "content"
  | "content-section"
  | "not-found"
  | "redirect"
  | "rewrite"
  | "embed"
  | "route-handler"
  | "metadata";

export type ShellLabels = {
  close: string;
  minimize: string;
  maximize: string;
  restore: string;
  workspace: string;
  wiki: string;
  myPath: string;
  home: string;
  start: string;
  wallets: string;
  use: string;
  learn: string;
  build: string;
  ecosystem: string;
  library: string;
  network: string;
  donate: string;
  contribute: string;
  settings: string;
  tutorials: string;
  visualizers: string;
  hackathon: string;
  ambassadors: string;
  developers: string;
  merchantMap: string;
  brand: string;
  privacy: string;
  github: string;
  search: string;
  launchpad: string;
  pages: string;
};

export type ShellProps = {
  children: React.ReactNode;
  locale: string;
  routeType: RouteType | "unknown";
  labels: ShellLabels;
  searchItems: readonly Searcher[];
};

export type SkinInterface = {
  kind: "skin";
  id: string;
  name: string;
  hint: string;
  sampleFont: string;
};

export type ShellInterface = {
  kind: "shell";
  id: string;
  name: string;
  hint: string;
  sampleFont: string;
  shell: ShellId;
  supports: readonly RouteType[] | "all";
};

export type Destination = {
  kind: "destination";
  id: string;
  name: string;
  url: string;
};

export type ActiveInterface = SkinInterface | ShellInterface;

export const WORKSPACE_DESTINATION_URL =
  process.env.NEXT_PUBLIC_WORKSPACE_URL ||
  process.env.NEXT_PUBLIC_DESKTOP_INTERFACE_URL ||
  "https://zechub-wiki-workspace.vercel.app";

export const INTERFACES: readonly ActiveInterface[] = [
  {
    kind: "skin",
    id: "classic",
    name: "Classic",
    hint: "The standard ZecHub look",
    sampleFont: "var(--font-heading), ui-monospace, monospace",
  },
  {
    kind: "skin",
    id: "reader",
    name: "Reader",
    hint: "Serif type, a calm column, less motion",
    sampleFont: "var(--font-reader), Georgia, serif",
  },
  {
    kind: "skin",
    id: "text",
    name: "Text",
    hint: "Plain text, keyboard first, no images",
    sampleFont: "ui-monospace, 'Courier New', monospace",
  },
  {
    kind: "shell",
    id: "desktop",
    name: "Desktop",
    hint: "The full wiki as a Mac-style desktop",
    sampleFont: "ui-serif, Georgia, 'Times New Roman', serif",
    shell: "desktop",
    supports: "all",
  },
];

export const DESTINATIONS: readonly Destination[] = [
  {
    kind: "destination",
    id: "workspace",
    name: "Workspace",
    url: WORKSPACE_DESTINATION_URL,
  },
];

export const DEFAULT_INTERFACE = "classic";

export function getInterface(id: string): ActiveInterface | undefined {
  return INTERFACES.find((item) => item.id === id);
}

export function isInterfaceId(value: unknown): value is string {
  return typeof value === "string" && INTERFACES.some((item) => item.id === value);
}

export function isSkinInterface(option: ActiveInterface): option is SkinInterface {
  return option.kind === "skin";
}

export function isShellInterface(option: ActiveInterface): option is ShellInterface {
  return option.kind === "shell";
}

export function isDestinationId(value: unknown): value is string {
  return typeof value === "string" && DESTINATIONS.some((item) => item.id === value);
}

export function applyInterface(
  id: string,
  root: HTMLElement = document.documentElement,
): void {
  if (!isInterfaceId(id) || id === DEFAULT_INTERFACE) root.removeAttribute(DATA_ATTRIBUTE);
  else root.setAttribute(DATA_ATTRIBUTE, id);
}

export function savedInterface(
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
): string {
  try {
    const saved = storage?.getItem(INTERFACE_KEY);
    return isInterfaceId(saved) ? saved : DEFAULT_INTERFACE;
  } catch {
    return DEFAULT_INTERFACE;
  }
}

export function saveInterface(
  id: string,
  storage: Pick<Storage, "setItem"> | null = safeStorage(),
): void {
  if (!isInterfaceId(id)) return;
  try {
    storage?.setItem(INTERFACE_KEY, id);
  } catch {
    return;
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
