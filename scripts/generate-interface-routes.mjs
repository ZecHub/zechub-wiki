import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = join(root, "src/app");
const APP_LOCALE = join(APP, "[locale]");
export const OUT = join(root, "src/lib/interface-routes.generated.json");

const TYPES = [
  "home",
  "static",
  "content",
  "content-section",
  "not-found",
  "redirect",
  "rewrite",
  "embed",
  "route-handler",
  "metadata",
];

const CLIENT_HEAVY = [
  "/dex",
  "/network",
  "/tools",
  "/visualizer/consensus",
  "/zcash-evolution",
  "/map",
  "/zcash-global-ambassadors",
  "/visual-identity",
  "/dashboard",
  "/chain-stats",
];

const importTs = (rel) => import(pathToFileURL(join(root, rel)).href);

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const next = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(next));
    else out.push(next);
  }
  return out;
}

export function scanPagePaths() {
  return walk(APP_LOCALE)
    .filter((file) => file.endsWith(`${sep}page.tsx`))
    .map((file) => {
      const dir = relative(APP_LOCALE, dirname(file)).split(sep).filter(Boolean);
      if (dir.some((segment) => segment.startsWith("[") || segment.startsWith("("))) {
        return null;
      }
      return dir.length ? `/${dir.join("/")}` : "/";
    })
    .filter(Boolean)
    .sort();
}

export function scanHandlerPaths() {
  const api = walk(join(APP, "api"))
    .filter((file) => file.endsWith(`${sep}route.ts`))
    .map((file) => {
      const dir = relative(APP, dirname(file)).split(sep).filter(Boolean);
      return `/${dir.join("/")}`;
    })
    .filter((path) => !path.includes("["));
  const rss = join(APP_LOCALE, "rss.xml/route.ts");
  return [...new Set([...api, existsSync(rss) ? "/rss.xml" : null].filter(Boolean))].sort();
}

export async function loadContentTitles() {
  const owner = (process.env.OWNER ?? "ZecHub").trim();
  const repo = (process.env.REPO ?? "zechub").trim();
  const branch = (process.env.BRANCH ?? "main").trim();
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/translation/menu-titles/en.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`content manifest fetch failed ${res.status} for ${url}`);
  }
  const data = await res.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("content manifest is not an object");
  }
  const titles = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === "string" && value.trim()) titles[key] = value.trim();
  }
  if (Object.keys(titles).length === 0) {
    throw new Error("content manifest is empty");
  }
  return titles;
}

export function buildManifest({
  pagePaths,
  contentTitles,
  redirects,
  rewrites,
  locales,
  defaultLocale,
  handlerPaths,
  metadataPaths,
  keyToWikiPath,
}) {
  const pageSet = new Set(pagePaths);
  const contentPaths = [
    ...new Set(
      Object.keys(contentTitles)
        .map((key) => keyToWikiPath(key))
        .filter((path) => path !== "/" && !pageSet.has(path)),
    ),
  ].sort();
  const contentSections = [
    ...new Set(
      contentPaths.map((path) => `/${path.split("/").filter(Boolean)[0]}`),
    ),
  ]
    .filter((path) => path !== "/" && !pageSet.has(path))
    .sort();

  const home = {
    type: "home",
    path: "/",
    url: "/",
    locale: defaultLocale,
    source: "app",
    shell: "wrap",
    features: [],
  };

  const staticRows = [];
  const addStatic = (path, locale, features = []) => {
    if (!pageSet.has(path)) return;
    staticRows.push({
      type: "static",
      path,
      url: locale === defaultLocale ? path : `/${locale}${path}`,
      locale,
      source: "app",
      shell: "wrap",
      features,
    });
  };
  addStatic("/governance-howto", defaultLocale, ["no-locale-prefix"]);
  addStatic("/governance-howto", "es");
  addStatic("/governance-howto", "ar", ["rtl"]);
  addStatic("/dao", defaultLocale);
  for (const path of CLIENT_HEAVY) {
    if (staticRows.filter((row) => row.features.includes("client-heavy")).length >= 3) {
      break;
    }
    if (pageSet.has(path)) addStatic(path, defaultLocale, ["client-heavy"]);
  }

  const contentSectionRows = contentSections.map((path) => ({
    type: "content-section",
    path,
    url: path,
    locale: defaultLocale,
    source: "content",
    shell: "wrap",
    features: [],
  }));

  const contentRows = contentSections
    .map((section) =>
      contentPaths.find((path) => path.startsWith(`${section}/`)),
    )
    .filter(Boolean)
    .map((path) => ({
      type: "content",
      path,
      url: path,
      locale: defaultLocale,
      source: "content",
      shell: "wrap",
      features: [],
    }));

  const notFound = {
    type: "not-found",
    path: "/this-page-does-not-exist",
    url: "/this-page-does-not-exist",
    locale: defaultLocale,
    source: "app",
    shell: "wrap",
    features: [],
  };

  const redirectRows = redirects
    .filter((item) => !item.source.includes(":") && !item.source.includes("*"))
    .map((item) => ({
      type: "redirect",
      path: item.source,
      url: item.source,
      target: item.destination,
      locale: defaultLocale,
      source: "redirect",
      shell: "skip",
      features: [],
    }));

  const rewriteRows = rewrites
    .filter(
      (item) =>
        !item.source.includes(":") &&
        !item.source.includes("*") &&
        !item.source.endsWith(".xml") &&
        !item.source.includes(".md"),
    )
    .map((item) => ({
      type: "rewrite",
      path: item.source,
      url: item.source,
      target: item.destination,
      locale: defaultLocale,
      source: "rewrite",
      shell: "wrap",
      features: [],
    }));

  const embedRows = pagePaths
    .filter((path) => path.startsWith("/embed"))
    .map((path) => ({
      type: "embed",
      path,
      url: path,
      locale: defaultLocale,
      source: "app",
      shell: "skip",
      features: [],
    }));

  const handlerRows = handlerPaths
    .filter((path) => path === "/rss.xml")
    .map((path) => ({
      type: "route-handler",
      path,
      url: path,
      locale: defaultLocale,
      source: "handler",
      shell: "skip",
      features: [],
    }));

  const metadataRows = metadataPaths.map((path) => ({
    type: "metadata",
    path,
    url: path,
    locale: defaultLocale,
    source: "metadata",
    shell: "skip",
    features: [],
  }));

  const typeIndex = new Map(TYPES.map((type, index) => [type, index]));
  const routes = [
    home,
    ...staticRows,
    ...contentSectionRows,
    ...contentRows,
    notFound,
    ...redirectRows,
    ...rewriteRows,
    ...embedRows,
    ...handlerRows,
    ...metadataRows,
  ].sort((a, b) => {
    const byType = typeIndex.get(a.type) - typeIndex.get(b.type);
    if (byType !== 0) return byType;
    const byPath = a.path.localeCompare(b.path);
    if (byPath !== 0) return byPath;
    return a.locale.localeCompare(b.locale);
  });

  for (const type of TYPES) {
    if (!routes.some((route) => route.type === type)) {
      throw new Error(`route type ${type} has no representative path`);
    }
  }

  return {
    contractVersion: 1,
    types: TYPES,
    staticPaths: pagePaths,
    contentSections,
    handlerPaths,
    metadataPaths,
    routes,
    counts: {
      explicitPages: pagePaths.length,
      contentPages: contentPaths.length,
      locales: locales.length,
    },
  };
}

export async function buildManifestFromRepo() {
  const [{ routing }, { keyToWikiPath }, { redirects, rewrites }] =
    await Promise.all([
      importTs("src/i18n/routing.ts"),
      importTs("src/lib/wikiPaths.ts"),
      importTs("src/lib/routeConfig.mjs"),
    ]);
  const contentTitles = await loadContentTitles();
  return buildManifest({
    pagePaths: scanPagePaths(),
    contentTitles,
    redirects,
    rewrites,
    locales: routing.locales,
    defaultLocale: routing.defaultLocale,
    handlerPaths: scanHandlerPaths(),
    metadataPaths: ["/sitemap.xml", "/robots.txt"],
    keyToWikiPath,
  });
}

export async function writeManifest() {
  const manifest = await buildManifestFromRepo();
  writeFileSync(OUT, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  writeManifest()
    .then((manifest) => {
      console.log(`wrote ${manifest.routes.length} interface routes`);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
