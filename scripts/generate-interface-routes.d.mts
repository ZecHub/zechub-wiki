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

export type RouteFeature =
  | "client-heavy"
  | "rtl"
  | "no-locale-prefix"
  | "dynamic";

export type RouteEntry = {
  type: RouteType;
  path: string;
  url: string;
  target?: string;
  locale: string;
  source: "app" | "content" | "redirect" | "rewrite" | "handler" | "metadata";
  shell: "wrap" | "skip";
  features: RouteFeature[];
};

export type RouteManifest = {
  contractVersion: number;
  types: RouteType[];
  staticPaths: string[];
  contentSections: string[];
  handlerPaths: string[];
  metadataPaths: string[];
  routes: RouteEntry[];
  counts: {
    explicitPages: number;
    contentPages: number;
    locales: number;
  };
};

export type RedirectEntry = {
  source: string;
  destination: string;
  permanent?: boolean;
};

export type RewriteEntry = {
  source: string;
  destination: string;
};

export type BuildManifestInput = {
  pagePaths: string[];
  contentTitles: Record<string, string>;
  redirects: readonly RedirectEntry[];
  rewrites: readonly RewriteEntry[];
  locales: readonly string[];
  defaultLocale: string;
  handlerPaths: string[];
  metadataPaths: string[];
  keyToWikiPath: (key: string) => string;
};

export const OUT: string;
export function scanPagePaths(): string[];
export function scanHandlerPaths(): string[];
export function loadContentTitles(): Promise<Record<string, string>>;
export function buildManifest(input: BuildManifestInput): RouteManifest;
export function buildManifestFromRepo(): Promise<RouteManifest>;
export function writeManifest(): Promise<RouteManifest>;
