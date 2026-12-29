/** @jest-environment node */
import { NextRequest } from "next/server";

const getContent = jest.fn();
jest.mock("octokit", () => ({
  Octokit: jest.fn(() => ({ rest: { repos: { getContent } } })),
}));

import { GET } from "./route";

const call = (path: string) =>
  GET(new NextRequest(`https://zechub.wiki/api/github/file?path=${encodeURIComponent(path)}`));

beforeEach(() => {
  getContent.mockReset();
  process.env.GITHUB_TOKEN = "t";
  process.env.OWNER = "ZecHub";
  process.env.REPO = "zechub";
});

it("serves the wallets file with a CDN cache header", async () => {
  getContent.mockResolvedValue({ data: { path: "site/Using_Zcash/Wallets.md", content: "IyBXYWxsZXRz" } });
  const res = await call("/site/Using_Zcash/Wallets.md");

  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toContain("s-maxage=300");
});

it("answers 404, not 500, when GitHub has no such file", async () => {
  getContent.mockRejectedValue(Object.assign(new Error("Not Found"), { status: 404 }));
  const res = await call("wallets.md");

  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: "File not found" });
});

it("still answers 500 when GitHub itself fails", async () => {
  getContent.mockRejectedValue(Object.assign(new Error("boom"), { status: 502 }));
  expect((await call("wallets.md")).status).toBe(500);
});
