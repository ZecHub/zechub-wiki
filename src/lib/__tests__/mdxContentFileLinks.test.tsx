import React, { ComponentType, HTMLProps } from "react";
import { render, screen } from "@testing-library/react";
import MdxComponents from "@/components/MdxComponents/MdxComponent";
import { rehypeStripDangerous } from "@/lib/rehypeStripDangerous";

// unist-util-visit is ESM-only and this Jest setup can't load it; the tree below
// is flat, so a plain walk over the named node types is enough.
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
// Link tests do not need the content-fetching or video runtimes. The locale-aware
// Link becomes a plain anchor marked data-internal, so both kinds can be told apart.
jest.mock("@/i18n/navigation", () => ({
  Link: (props: { href: string; children?: unknown }) =>
    jest.requireActual("react").createElement("a", { href: props.href, "data-internal": "true" }, props.children),
}));
jest.mock("@/lib/helpers", () => ({
  transformGithubFilePathToWikiLink: jest.fn((path: string) => path),
}));
jest.mock("@/components/LiteYouTube", () => () => null);

const A = MdxComponents.a as ComponentType<HTMLProps<HTMLAnchorElement>>;

const link = (href: string) => {
  render(<A href={href}>the link</A>);
  return screen.getByText("the link").closest("a") as HTMLAnchorElement;
};

/**
 * Articles link to each other the way the content repository stores them:
 * "./Sprout.md" next to "Canopy.md". On the wiki a URL ending in .md serves the
 * page's Markdown source, so such a link has to name the page instead.
 */
describe("MDX links to other content files", () => {
  it.each([
    ["./Sprout.md", "./sprout"],
    ["NU6_1.md", "nu6-1"],
    ["./zk_SNARKS.md", "./zk-snarks"],
    ["../Using_Zcash/Unified_Addresses.md", "../using-zcash/unified-addresses"],
    ["./Viewing_Keys.md#incoming-viewing-keys", "./viewing-keys#incoming-viewing-keys"],
    ["./NOTES.MD", "./notes"],
  ])("turns %s into the page link %s", (href, page) => {
    expect(link(href)).toHaveAttribute("href", page);
  });

  it("opens the page in the same tab", () => {
    const a = link("./Sprout.md");
    expect(a).not.toHaveAttribute("target");
    expect(a).not.toHaveAttribute("rel");
  });

  it.each([
    "https://github.com/zcash/zips/blob/main/README.md",
    "//example.com/notes.md",
    "mailto:notes.md@example.com",
    "./diagram.png",
    "./Sprout.md?plain=1",
  ])("leaves %s as an outside link in a new tab", (href) => {
    const a = link(href);
    expect(a).toHaveAttribute("href", href);
    expect(a).toHaveAttribute("target", "_blank");
  });

  it("leaves wiki paths to the locale-aware Link", () => {
    const a = link("/zcash-tech/sprout");
    expect(a).toHaveAttribute("href", "/zcash-tech/sprout");
    expect(a).toHaveAttribute("data-internal", "true");
  });

  // Browsers drop leading whitespace and control characters and read "\" as "/", so these
  // can name another host. They must render exactly as without the content-file rule.
  it.each([
    "\t//evil.example/x.md",
    "\n//evil.example/x.md",
    " //evil.example/x.md",
    "\u0001//evil.example/x.md",
    "\tFROST.md",
    "//evil.example/x.md",
    "\\\\evil.example\\x.md",
    "http:/\\evil.example/x.md",
    "https://evil.example/x.md",
  ])("does not turn %j into a same-tab page link", (href) => {
    const a = link(href);
    expect(a).toHaveAttribute("href", href);
    expect(a).toHaveAttribute("target", "_blank");
    expect(a).toHaveAttribute("rel", "noreferrer");
    expect(a).not.toHaveAttribute("data-internal");
  });

  // "_" is not a scheme character, but after "_" becomes "-" these would be one
  // ("ms-settings:"). Unicode spaces, zero-width and fullwidth characters are not part
  // of a content file name either. All of them must render exactly as without the rule.
  it.each([
    "ms_settings:privacy.md",
    "ms_msdt:/id%20PCWDiagnostic.md",
    "search_ms:query=x.md",
    "ms_word:ofe|u|https:/evil.example/x.docx.md",
    "x_y:alert(1).md",
    "a_b:x.md",
    "1:2.md",
    "http:/evil.example/x.md",
    "\u00a0FROST.md",
    "\u2028FROST.md",
    "\ufeffFROST.md",
    "\u3000FROST.md",
    "FR\u200bOST.md",
    "\uff26ROST.md",
    "FR\uff2fST.md",
  ])("leaves %j as an outside link, not a same-tab page link", (href) => {
    const a = link(href);
    expect(a).toHaveAttribute("href", href);
    expect(a).toHaveAttribute("target", "_blank");
    expect(a).toHaveAttribute("rel", "noreferrer");
    expect(a).not.toHaveAttribute("data-internal");
  });

  it("passes a fragment through unchanged", () => {
    const a = link("FROST.md#Key_Generation");
    expect(a).toHaveAttribute("href", "frost#Key_Generation");
    expect(a).not.toHaveAttribute("target");
  });

  // On GitHub, where the content is written, "/newsletter/newsletterbasics.md" names a file at the repository root.
  // Outside site/ that file has no wiki page, so the link opens it on GitHub instead of a 404 under the locale.
  it.each([
    ["/newsletter/newsletterbasics.md", "https://github.com/ZecHub/zechub/blob/main/newsletter/newsletterbasics.md"],
    ["/newsletter/newslettertemplate.md#format", "https://github.com/ZecHub/zechub/blob/main/newsletter/newslettertemplate.md#format"],
    ["/README.md", "https://github.com/ZecHub/zechub/blob/main/README.md"],
  ])("opens the repository file %s on GitHub", (href, target) => {
    const a = link(href);
    expect(a).toHaveAttribute("href", target);
    expect(a).toHaveAttribute("target", "_blank");
    expect(a).not.toHaveAttribute("data-internal");
  });

  it.each(["/site/Zcash_Tech/FROST.md", "/zcash-tech/sprout", "/\\evil.example/x.md", "//evil.example/x.md", "/a/../x.md"])(
    "does not send %j to GitHub",
    (href) => {
      expect(link(href).getAttribute("href")).not.toMatch(/^https:\/\/github\.com/);
    },
  );

  it("leaves /\\evil.example/x.md to the locale-aware Link, unchanged", () => {
    const a = link("/\\evil.example/x.md");
    expect(a).toHaveAttribute("href", "/\\evil.example/x.md");
    expect(a).toHaveAttribute("data-internal", "true");
  });
});

/**
 * On a content page the sanitizer runs first and the link component second. A link
 * has to survive the sanitizer and then point at the neighbouring page, so these
 * run both steps and resolve the result the way the browser does.
 */
describe("MDX links to content files, after the content sanitizer", () => {
  const rendered = (href: string, page: string) => {
    const tree = { type: "root", children: [{ type: "element", tagName: "a", properties: { href }, children: [] }] };
    rehypeStripDangerous()(tree);
    const a = link(tree.children[0].properties.href as unknown as string);
    const kept = a.getAttribute("href");
    return { a, url: kept ? new URL(kept, page).pathname + new URL(kept, page).hash : null };
  };

  it.each([
    // FROST Escrow names its neighbour the way the content repository stores it.
    ["FROST.md", "https://zechub.wiki/zcash-tech/frost-escrow", "/zcash-tech/frost"],
    ["Zcash_Wallet_Syncing.md", "https://zechub.wiki/zcash-tech/detecting-shielded-payments", "/zcash-tech/zcash-wallet-syncing"],
    ["./Viewing_Keys.md#incoming-viewing-keys", "https://zechub.wiki/zcash-tech/zecd", "/zcash-tech/viewing-keys#incoming-viewing-keys"],
    ["../Using_Zcash/Unified_Addresses.md", "https://zechub.wiki/zcash-tech/zallet", "/using-zcash/unified-addresses"],
    // A translated page keeps its language prefix.
    ["Zakura_Node.md", "https://zechub.wiki/es/zcash-tech/zallet", "/es/zcash-tech/zakura-node"],
  ])("sends %s on %s to %s in the same tab", (href, page, target) => {
    const { a, url } = rendered(href, page);
    expect(url).toBe(target);
    expect(a).not.toHaveAttribute("target");
  });

  it.each(["javascript:alert(1)", "ms_settings:privacy.md", "x_y:alert(1).md"])("still drops %j", (href) => {
    const { url } = rendered(href, "https://zechub.wiki/zcash-tech/frost-escrow");
    expect(url).toBeNull();
  });
});
