import { isAllowedUrl, isScriptUrl, normalizeUrl } from "@/lib/urlAllowlist";
import { rehypeStripDangerous } from "@/lib/rehypeStripDangerous";

// unist-util-visit is ESM-only and this Jest setup can't load it; the trees
// below are flat, so a plain walk over the named node types is enough.
jest.mock("unist-util-visit", () => ({
  SKIP: "skip",
  visit: (tree: any, types: string[], visitor: Function) => {
    const walk = (node: any, index?: number, parent?: any) => {
      if (types.includes(node.type)) visitor(node, index, parent);
      (node.children || []).forEach((child: any, i: number) => walk(child, i, node));
    };
    walk(tree);
  },
}));

describe("urlAllowlist", () => {
  it("rejects control-character javascript schemes", () => {
    expect(isScriptUrl("java\tscript:alert(1)")).toBe(true);
    expect(isScriptUrl("java\nscript:alert(1)")).toBe(true);
    expect(isScriptUrl("java\rscript:alert(1)")).toBe(true);
    expect(isScriptUrl("javascript:alert(1)")).toBe(true);
    expect(isScriptUrl("  javascript:alert(1)")).toBe(true);
    expect(isScriptUrl("JAVASCRIPT:alert(1)")).toBe(true);
    expect(isAllowedUrl("java\tscript:alert(1)")).toBe(false);
    expect(isAllowedUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedUrl("vbscript:msgbox(1)")).toBe(false);
  });

  it("allows normal links", () => {
    expect(isAllowedUrl("https://zechub.wiki")).toBe(true);
    expect(isAllowedUrl("http://example.com")).toBe(true);
    expect(isAllowedUrl("mailto:hello@example.com")).toBe(true);
    expect(isAllowedUrl("/site/foo")).toBe(true);
    expect(isAllowedUrl("#heading")).toBe(true);
    expect(isAllowedUrl("./relative")).toBe(true);
    expect(isAllowedUrl("../up")).toBe(true);
  });

  it("normalizes controls before matching", () => {
    expect(normalizeUrl("java\tscript:alert(1)")).toBe("javascript:alert(1)");
    expect(normalizeUrl("  https://ok  ")).toBe("https://ok");
  });

  it("rejects empty and non-strings", () => {
    expect(isAllowedUrl("")).toBe(false);
    expect(isAllowedUrl(null)).toBe(false);
    expect(isAllowedUrl(undefined)).toBe(false);
    expect(isScriptUrl(1)).toBe(false);
  });

  // Articles link a neighbouring page by its file name, as in [FROST](FROST.md); the
  // browser resolves that against the current page, so it stays on this site.
  it.each([
    "FROST.md",
    "Zcash_Wallet_Syncing.md",
    "UPPER_CASE.MD",
    "article-1-finite-fields.md#x",
    "zcash-foundations-series/article-0/article-0-shielded-transaction.md",
    "./frost",
    "../x/y",
    "../Using_Zcash/Unified_Addresses.md",
    "#anchor",
    "/abs/path",
  ])("allows the relative link %j", (url) => {
    expect(isAllowedUrl(url)).toBe(true);
  });

  // Only a link to a .md content file is let through bare. Everything else without a
  // prefix stays stripped, as before, including anything a browser could read as a scheme.
  it.each([
    "frost",
    "page#section",
    "?q=1",
    "image-1.png",
    "Livestream%20Setup%2078cbdbd99e4a42d7b5565978aa5e4488/stream-cable-setup.jpg",
    "ms_settings:privacy.md",
    "ms_msdt:/id%20PCWDiagnostic.md",
    "search_ms:query=x.md",
    "ms_word:ofe|u|https:/evil.example/x.docx.md",
    "x_y:alert(1).md",
    "a_b:x.md",
    "1:2.md",
    "_:x.md",
    "x//evil.example.md",
    "x/\\evil.example.md",
    "My%20File.md",
    "FROST.md?plain=1",
    "FROST.md#//evil.example",
    "FROST.md#javascript:alert(1)",
    "\u00a0FROST.md",
    "\u2028FROST.md",
    "\ufeffFROST.md",
    "\u3000FROST.md",
    "\tFROST.md",
    " FROST.md",
    "FR\u200bOST.md",
    "\uff26ROST.md",
    "Zcash_\u00c9t\u00e9.md",
  ])("leaves %j stripped", (url) => {
    expect(isAllowedUrl(url)).toBe(false);
  });

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    "\u0001javascript:alert(1)",
    "  javascript:alert(1)",
    "vbscript:msgbox(1)",
    "VBScript:msgbox(1)",
    "data:text/html,<script>alert(1)</script>",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "data:image/png;base64,iVBORw0KGgo=",
    "file:///etc/passwd",
    "frost.md:x",
    // Undecoded character references must not pass as a path.
    "&#106;avascript:alert(1)",
    "&#x6A;avascript:alert(1)",
    "javascript&colon;alert(1)",
    // Browsers read a leading backslash like a slash, so these name another host.
    "\\\\evil.com",
    "\\/evil.com",
    "\\evil.com",
    "\t\\\\evil.com",
  ])("rejects %j", (url) => {
    expect(isAllowedUrl(url)).toBe(false);
  });
});

const hastLink = (href: string, tagName = "a", key = "href") => ({
  type: "root",
  children: [{ type: "element", tagName, properties: { [key]: href }, children: [] }],
});

const jsxLink = (href: string, name = "a", key = "href") => ({
  type: "root",
  children: [
    {
      type: "mdxJsxTextElement",
      name,
      attributes: [{ type: "mdxJsxAttribute", name: key, value: href }],
      children: [],
    },
  ],
});

const sanitize = (tree: any) => {
  rehypeStripDangerous()(tree);
  return tree.children[0];
};

describe("rehypeStripDangerous URL attributes", () => {
  it.each(["FROST.md", "../Using_Zcash/Unified_Addresses.md", "./frost", "../x/y", "#anchor", "/abs/path"])(
    "keeps the relative href %j on markdown and JSX links",
    (href) => {
      expect(sanitize(hastLink(href)).properties.href).toBe(href);
      expect(sanitize(jsxLink(href)).attributes).toEqual([
        { type: "mdxJsxAttribute", name: "href", value: href },
      ]);
    },
  );

  it.each(["javascript:alert(1)", "java\tscript:alert(1)", "vbscript:msgbox(1)", "data:text/html,x", "\\\\evil.com", "\\/evil.com", "frost", "image-1.png", "ms_settings:privacy.md", "x_y:alert(1).md"])(
    "strips the href %j on markdown and JSX links",
    (href) => {
      expect(sanitize(hastLink(href)).properties).not.toHaveProperty("href");
      expect(sanitize(jsxLink(href)).attributes).toEqual([]);
    },
  );
});
