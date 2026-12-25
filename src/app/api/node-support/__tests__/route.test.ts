/**
 * @jest-environment node
 */
import { GET } from "../route";

const fetchMock = jest.fn();
let zebraLatest: string | null;
const ask = (query: string) => GET({ url: `https://zechub.wiki/api/node-support?${query}` } as never);

const RAW = "https://raw.githubusercontent.com";
const SOURCES: Record<string, string> = {
  [`${RAW}/ZcashFoundation/zebra/v8.0.1/zebrad/src/components/sync/end_of_support.rs`]: "pub const EOS_HEIGHT: Height = Height(3_777_123);",
  [`${RAW}/zakura-core/zakura/v1.10.2/crates/zakurad/src/components/sync/end_of_support.rs`]:
    "pub const ESTIMATED_RELEASE_HEIGHT: u32 = 3_694_555;\npub const EOS_PANIC_AFTER: u32 = 45;\nconst MAINNET_EOS_HEIGHT: Height = Height(3_728_739);",
  [`${RAW}/zakura-core/zakura/v1.11.0/crates/zakurad/src/components/sync/end_of_support.rs`]: "// moved elsewhere",
};

beforeEach(() => {
  zebraLatest = "v8.0.1";
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input: string) => {
    const url = String(input);
    if (url.endsWith("/releases/latest")) {
      const [repo, tag] = url.includes("zebra") ? ["ZcashFoundation/zebra", zebraLatest] : ["zakura-core/zakura", "v1.11.0"];
      if (tag === null) throw new Error("github.com is down");
      return new Response(null, { status: 302, headers: { location: `https://github.com/${repo}/releases/tag/${tag}` } });
    }
    if (url.startsWith("https://api.zecblock.com/")) {
      return Response.json({ data: [{ height: "3714524", timestamp: "1798216253" }] });
    }
    return url in SOURCES ? new Response(SOURCES[url]) : new Response("404", { status: 404 });
  });
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("GET /api/node-support", () => {
  it("answers for the newest release when no version is given", async () => {
    const response = await ask("software=zebra");

    expect(await response.json()).toEqual({
      software: "zebra",
      version: "8.0.1",
      newest: "8.0.1",
      lastHeight: 3_777_123,
      tip: { height: 3_714_524, time: 1_798_216_253 },
    });
    expect(response.headers.get("Cache-Control")).toContain("s-maxage");
  });

  it("answers for an older release and names the newest", async () => {
    const body = await (await ask("software=zakura&version=v1.10.2")).json();

    expect(body).toMatchObject({ version: "1.10.2", newest: "1.11.0", lastHeight: 3_728_739 });
  });

  it("has no last block for a release from before NU7, and doesn't look for its source", async () => {
    const body = await (await ask("software=zebra&version=6.4.2")).json();

    expect(body).toMatchObject({ version: "6.4.2", lastHeight: null });
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("raw.githubusercontent.com"))).toBe(false);
  });

  it("refuses other software and anything that isn't a release number, without asking anyone", async () => {
    for (const query of ["", "software=zcashd&version=6.0.0", "software=zebra&version=", "software=zebra&version=main", "software=zebra&version=8.0.0-rc.1"]) {
      expect((await ask(query)).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still answers about a typed version when the newest release is a candidate or unknown", async () => {
    for (const latest of ["v8.1.0-rc.0", null]) {
      zebraLatest = latest;
      const body = await (await ask("software=zebra&version=8.0.1")).json();
      expect(body).toMatchObject({ version: "8.0.1", newest: null, lastHeight: 3_777_123 });
      expect((await ask("software=zebra")).status).toBe(502);
    }
  });

  it("doesn't say that a release is missing when only its file may have moved", async () => {
    zebraLatest = "v9.9.9";
    for (const query of ["software=zebra&version=9.9.9", "software=zebra"]) {
      const response = await ask(query);

      expect(response.status).toBe(404);
      expect((await response.json()).error).toBe("Could not find the source of Zebra 9.9.9. Check the number. If it is right, the file has moved.");
    }
  });

  it("doesn't guess when the release keeps its last block somewhere else", async () => {
    expect((await ask("software=zakura&version=1.11.0")).status).toBe(502);
  });

  it("reports an outage instead of throwing", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const response = await ask("software=zebra");

    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBeNull();
  });
});
