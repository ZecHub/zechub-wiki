import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MDXRemote } from "@/components/MDXRemote";
import FaqGlance from "@/components/MdxComponents/FaqGlance";
import { rehypeStripDangerous } from "@/lib/rehypeStripDangerous";

// These tests use the real MDX compiler. It is an ES module, which Jest can't load by itself, so Node's
// own loader fetches it.
const load: (name: string) => Promise<any> = vm.runInThisContext("(name) => import(name)", {
  importModuleDynamically: vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER,
});
const real: { compileMDX?: any; visit?: any } = {};
const mockCompile = jest.fn((input: unknown) => real.compileMDX(input));
jest.mock("next-mdx-remote/rsc", () => ({ compileMDX: (input: unknown) => mockCompile(input) }));
jest.mock("unist-util-visit", () => ({
  SKIP: "skip",
  visit: (...args: unknown[]) => real.visit(...args),
}));

const PASS = ["mdxJsxFlowElement", "mdxFlowExpression", "mdxJsxTextElement", "mdxTextExpression"];
let mdxOptions: any;
let logged: jest.SpyInstance;

beforeAll(async () => {
  real.compileMDX = (await load("next-mdx-remote/rsc")).compileMDX;
  real.visit = (await load("unist-util-visit")).visit;
  mdxOptions = {
    remarkPlugins: [(await load("remark-gfm")).default],
    rehypePlugins: [[(await load("rehype-raw")).default, { passThrough: PASS }], rehypeStripDangerous],
  };
});
beforeEach(() => {
  mockCompile.mockClear();
  logged = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => logged.mockRestore());

const FILE = "translations/el/site/Glossary_and_FAQs/FAQ.md";

/** What a reader gets: the article's HTML, and its text without the tags. */
async function show(source: string) {
  const html = renderToStaticMarkup(
    await MDXRemote({
      source,
      file: FILE,
      components: { FaqGlance, h2: (p: any) => <h2 data-ours="yes">{p.children}</h2> },
      options: { blockJS: true, mdxOptions },
    }),
  );
  const box = document.createElement("div");
  box.innerHTML = html;
  return { html, box, text: (box.textContent ?? "").replace(/\s+/g, " ").trim() };
}

const after = "\n\n## Next part\n\nThe rest of the article, in **bold**.";

describe("an article without mistakes", () => {
  it("is compiled once, as it is, and nothing is logged", async () => {
    const source = `<FaqGlance items='[{"label":"a","text":"it&#39;s fine"}]' />${after}`;
    const { text, html } = await show(source);

    expect(text).toBe("ait's fine Next part The rest of the article, in bold.");
    expect(html).toContain('<h2 data-ours="yes">Next part</h2>');
    expect(mockCompile).toHaveBeenCalledTimes(1);
    expect(mockCompile.mock.calls[0][0]).toMatchObject({ source });
    expect(logged).not.toHaveBeenCalled();
  });
});

describe("mistakes that took nine translated pages down", () => {
  const cases: [name: string, source: string, text: string][] = [
    [
      "an apostrophe inside the quick answers (Greek, Hausa, Turkish)",
      `<FaqGlance items='[{"label":"zcashd","text":"Τρέξε Zebra, Zaino και Zallet αντ' αυτού.","href":"#z"},{"label":"NU7","text":"6 Kasım 2026'dan beri"}]' />`,
      "zcashdΤρέξε Zebra, Zaino και Zallet αντ' αυτού.NU76 Kasım 2026'dan beri",
    ],
    [
      "a stray quote after the quick answers (Yoruba)",
      `<FaqGlance items='[{"label":"Crate","text":"MIT ìwé àṣẹ","href":"https://docs.rs/pepper-sync"}]'" />`,
      "CrateMIT ìwé àṣẹ",
    ],
    [
      "a leftover of the translation model (Hausa)",
      "# Nuna adireshoshin Zcash</|assistant|>",
      "Nuna adireshoshin Zcash",
    ],
    [
      "a closing tag glued to the next word (Igbo)",
      `<span className="flex"><span className="dot"></spanỌkwa etiti - nkeji 7</span>`,
      "Ọkwa etiti - nkeji 7",
    ],
  ];

  it.each(cases)("shows the whole article after %s", async (_name, source, text) => {
    const shown = await show(source + after);

    expect(shown.text).toBe(`${text} Next part The rest of the article, in bold.`);
    expect(shown.box.querySelector("h2")?.dataset.ours).toBe("yes");
  });

  it("names the file and the reason in the log, once", async () => {
    await show(`# Zcash</|assistant|>${after}`);

    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged.mock.calls[0].join(" ")).toContain(FILE);
    expect(logged.mock.calls[0].join(" ")).toMatch(/Unexpected character `\|`/);
  });
});

describe("mistakes that compile, but stop React while it draws the page", () => {
  it.each([
    ["a style written as in HTML", '<span className="note" style="color:red">Uno</span>', ".note"],
    ["a style on a box", '<div className="note" style="text-align:center">\n\nUno\n\n</div>', ".note"],
    ["text inside a line break", "<br>Uno</br>", "br"],
    ["text inside a picture", '<img src="/a.png">Uno</img>', 'img[src="/a.png"]'],
  ])("shows the article with %s", async (_name, broken, tag) => {
    const { box: page, text } = await show(`${broken}${after}`);

    expect(text).toBe("Uno Next part The rest of the article, in bold.");
    expect(page.querySelector(tag)).not.toBeNull();
    expect(page.querySelector("h2")?.dataset.ours).toBe("yes");
  });
});

describe("any other mistake", () => {
  const box = `<FaqGlance items='[{"label":"Fee","text":"Small"}]' />`;

  it.each([
    ["a tag that is never closed", "<div>Uno"],
    ["a closing tag too many", "Uno</div>"],
    ["a tag cut in half", "Uno <b"],
    ["a lonely brace", "Uno { dos"],
    ["a less-than sign", "Uno <3 dos"],
    ["a tag nobody knows", "<Punto>Uno</Punto>"],
    ["a tag with a broken name", "<div>Uno <b<i>dos</i></div>"],
    ["a comment that never ends", "Uno\n\n<!-- dos"],
    ["a style nobody can read", '<b style="color">Uno</b'],
  ])("still shows the article in the reader's language after %s", async (_name, broken) => {
    const { text, box: page } = await show(`${box}\n\n${broken}${after}`);

    expect(text).toContain("FeeSmall");
    expect(text).toContain("Uno");
    expect(text).toContain("Next part");
    expect(text).toContain("The rest of the article, in bold.");
    expect(page.querySelector("h2")?.dataset.ours).toBe("yes");
    expect(page.querySelector("strong")?.textContent).toBe("bold");
  });

  it.each([
    ["the end of a video's box is broken", '<div className="video">\n  <iframe src="https://www.youtube.com/embed/x"></iframe>\n</di>'],
    ["the video itself never ends", '<div className="video">\n  <iframe src="https://www.youtube.com/embed/x" <3 />\n</div>'],
  ])("doesn't pull the next part into the video when %s", async (_name, video) => {
    const { box: page, text } = await show(`${video}${after}`);

    expect(page.querySelector(".video iframe")).not.toBeNull();
    expect(text).toBe("Next part The rest of the article, in bold.");
    expect(page.querySelector("h2")?.closest(".video")).toBeNull();
  });

  it("keeps classes, and doesn't show indented HTML or JSX styles as text", async () => {
    const { box: page, text } = await show(
      `Uno <3 dos\n\n<div className="card" style={{ maxWidth: 640 }}>\n\n    <p>Inside</p>\n\n</div>${after}`,
    );

    expect(page.querySelector(".card p")?.textContent).toBe("Inside");
    expect(page.querySelector("code")).toBeNull();
    expect(text).not.toMatch(/maxWidth|640/i);
  });

  it("shows what comes after a closing tag without its last character", async () => {
    const { box: page, text } = await show(`<div className="card">\n\nUno\n\n</div${after}`);

    expect(text).toBe("Uno Next part The rest of the article, in bold.");
    expect(page.querySelector("h2")?.closest(".card")).toBeNull();
  });

  it("shows what comes after a box that lost its closing slash", async () => {
    const { text } = await show(`${box.replace("/>", ">")}${after}`);

    expect(text).toBe("FeeSmall Next part The rest of the article, in bold.");
  });

  it("still reads the Markdown inside a box, and tags that go over several lines", async () => {
    const { box: page, text } = await show(
      `Uno <3 dos\n\n<div className="steps">\n![backup](/a.svg)\n**Save** it\n</div>\n\n<a\n  href="/wallets"\n  target="_blank"\n>\nWallets\n</a>${after}`,
    );

    expect(page.querySelector(".steps img")?.getAttribute("alt")).toBe("backup");
    expect(page.querySelector(".steps strong")?.textContent).toBe("Save");
    expect(page.querySelector('a[href="/wallets"]')?.textContent?.trim()).toBe("Wallets");
    expect(page.querySelector("blockquote")).toBeNull();
    expect(text).not.toMatch(/[*>]|!\[/);
  });

  it("still removes scripts and event handlers", async () => {
    const { html } = await show(
      `Uno <3 dos\n\n<script>alert(1)</script>\n\n<img src="/a.png" onerror="alert(2)" />\n\n<a href="javascript:alert(3)">x</a>${after}`,
    );

    expect(html).toContain("/a.png");
    expect(html).not.toMatch(/script|alert|onerror/i);
  });
});
