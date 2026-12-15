import { routing } from "@/i18n/routing";
import generated from "./interface-routes.generated.json";
import type { RouteType } from "./interfaces";

export type RouteFeature =
  | "client-heavy"
  | "rtl"
  | "no-locale-prefix"
  | "dynamic";

export type RouteSource =
  | "app"
  | "content"
  | "redirect"
  | "rewrite"
  | "handler"
  | "metadata";

export type RouteEntry = {
  type: RouteType;
  path: string;
  url: string;
  target?: string;
  locale: string;
  source: RouteSource;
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

export const manifest = generated as RouteManifest;

const staticPaths = new Set(manifest.staticPaths);
const contentSections = new Set(manifest.contentSections);
const handlerPaths = new Set(manifest.handlerPaths);
const metadataPaths = new Set(manifest.metadataPaths);
const redirectPaths = new Set(
  manifest.routes.filter((route) => route.type === "redirect").map((route) => route.path),
);
const rewritePaths = new Set(
  manifest.routes.filter((route) => route.type === "rewrite").map((route) => route.path),
);

function stripLocale(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length > 0 && (routing.locales as readonly string[]).includes(parts[0])) {
    parts.shift();
  }
  return `/${parts.join("/")}`;
}

export function matchRouteType(pathname: string): RouteType {
  const path = stripLocale(pathname);
  if (path === "/") return "home";
  if (path === "/embed" || path.startsWith("/embed/")) return "embed";
  if (redirectPaths.has(path)) return "redirect";
  if (rewritePaths.has(path)) return "rewrite";
  if (handlerPaths.has(path)) return "route-handler";
  if (metadataPaths.has(path)) return "metadata";
  if (staticPaths.has(path)) return "static";
  if (contentSections.has(path)) return "content-section";
  return "content";
}
