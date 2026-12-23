/** @jest-environment node */
// A page can only frame the hosts named by frame-src in the Content-Security-Policy that src/proxy.ts sends. A frame on
// any other host is an empty box for the reader, so its address has to be shown as a link instead.
import fs from "node:fs";
import path from "node:path";
import React, { ComponentProps, ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import MdxComponents from "@/components/MdxComponents/MdxComponent";
import { rewriteHelpBuildGuide } from "@/lib/pageOverrides/helpBuildGuide";
import proxy from "@/proxy";

// next-intl ships ES modules that Jest does not transform. Neither the policy nor the iframe handler depends on them.
jest.mock("next-intl/middleware", () => () => () => jest.requireActual("next/server").NextResponse.next());
jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));
jest.mock("@/i18n/navigation", () => ({ Link: "a" }));
jest.mock("@/lib/helpers", () => ({ transformGithubFilePathToWikiLink: jest.fn() }));

const SITE = "https://zechub.wiki";

const csp = proxy(new NextRequest(SITE)).headers.get("content-security-policy") ?? "";
const allowed = /frame-src ([^;]+)/.exec(csp)?.[1].replace("'self'", SITE).split(" ") ?? [];

const Iframe = MdxComponents.iframe as ComponentType<ComponentProps<"iframe">>;
const show = (props: ComponentProps<"iframe">) => renderToStaticMarkup(<Iframe {...props} />);

describe("MDX iframe handler", () => {
  test("links to a frame the policy blocks, named by its title or its host", () => {
    expect(show({ src: "https://noteforms.com/forms/x", title: "Contributor form" })).toMatch(
      /^<a href="https:\/\/noteforms\.com\/forms\/x" target="_blank"[^>]*>Contributor form</,
    );
    expect(show({ src: "//noteforms.com/forms/x" })).toMatch(
      /^<a href="https:\/\/noteforms\.com\/forms\/x" target="_blank"[^>]*>noteforms\.com</,
    );
  });

  test.each([
    "/embed/zcash",
    "embed/zcash",
    `${SITE}/embed/zcash`,
    "https://www.youtube.com/embed?list=PL0",
    "https://www.youtube-nocookie.com/embed?list=PL0",
  ])("keeps %s, which the policy allows, in a sandboxed frame", (src) => {
    expect(allowed).toContain(new URL(src, SITE).origin);
    expect(show({ src })).toMatch(/^<iframe [^>]*sandbox="allow-same-origin allow-popups allow-forms"/);
  });

  test("keeps a frame on every host the policy allows", () => {
    expect(allowed).toContain("https://www.youtube.com");
    expect(allowed.filter((origin) => !show({ src: `${origin}/embed` }).startsWith("<iframe"))).toEqual([]);
  });

  test.each([undefined, "https://[not-a-host", "data:text/html,hi", "javascript:alert(1)"])(
    "never links to %s",
    (src) => {
      expect(show({ src })).not.toContain("<a");
    },
  );

  test("keeps YouTube videos click-to-load", () => {
    expect(show({ src: "https://www.youtube.com/embed/Lb5Bvl1GkRQ" })).toMatch(/^<button /);
  });
});

test("the English Help Build ZecHub page opens the contributor form from a button", () => {
  const page = rewriteHelpBuildGuide("# Help Build ZecHub\n");
  expect(/<(\w+)[^<]*noteforms\.com/.exec(page)?.[1]).toBe("LinkButton");
});

describe("frame addresses written in src", () => {
  // The src of every <iframe>, and the embedUrl / videoEmbedUrl fields that components pass to one.
  const addresses = fs
    .readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => /\.[jt]sx?$/.test(file) && !file.includes("__tests__"))
    .flatMap((file) => {
      const source = fs.readFileSync(path.join("src", file), "utf8");
      const found = source.matchAll(/(?:<iframe\b[^<]*?\ssrc=|mbedUrl:)\s*\{?\s*["'`]((?:https?:)?\/\/[^"'`\s$]+)/g);
      return [...found].map((m) => ({ file, url: new URL(m[1], SITE) }));
    })
    // The BTCPay guide shows an embed snippet on a host reserved for documentation.
    .filter(({ url }) => !url.hostname.endsWith(".example.com"));

  test("are found in page rewrites, data fields and component JSX", () => {
    expect(addresses.map(({ file }) => file)).toEqual(
      expect.arrayContaining([
        "lib/pageOverrides/helpBuildGuide.ts",
        "components/Hackathon/Hackathon.tsx",
        "components/LiteYouTube.tsx",
      ]),
    );
  });

  test("are allowed by the policy or shown as a link", () => {
    const empty = addresses.filter(({ file, url }) => {
      if (allowed.includes(url.origin)) return false;
      // Page rewrites are MDX, so their frames go through the handler. A component's own frame does not.
      return !file.startsWith("lib/pageOverrides/") || show({ src: url.href }).includes("<iframe");
    });
    expect(empty.map(({ file, url }) => `${file}: ${url}`)).toEqual([]);
  });
});
