/** @jest-environment node */
import fs from "node:fs";
import { GET } from "@/app/[locale]/rss.xml/route";

// The end of each file on 23 December 2026. shielded_supply.json also has the
// development lockbox that started with NU8 in it (4,907,573).
const files: Record<string, unknown> = {
  "shielded_supply.json": [{ close: "12/23/2026", supply: 4907573 }],
  "sprout_supply.json": [{ close: "12/23/2026", supply: 12224 }],
  "sapling_supply.json": [{ close: "12/23/2026", supply: 245346 }],
  "orchard_supply.json": [{ close: "12/23/2026", supply: 234204 }],
  "ironwood_supply.json": [{ close: "12/23/2026", supply: 4414859 }],
};

function serve(contents: Record<string, unknown>) {
  const realRead = fs.readFileSync;
  jest.spyOn(fs, "readFileSync").mockImplementation(((file: string, ...rest: never[]) => {
    const name = String(file).match(/public\/data\/zcash\/(.+)$/)?.[1];
    if (!name) return realRead(file, ...rest);
    if (!(name in contents)) throw new Error(`ENOENT: ${name}`);
    return JSON.stringify(contents[name]);
  }) as typeof fs.readFileSync);
}

describe("shielded supply RSS feed", () => {
  afterEach(() => jest.restoreAllMocks());

  it("publishes the four shielded pools added up", async () => {
    serve(files);
    const xml = await (await GET()).text();
    expect(xml).toContain("<title><![CDATA[Shielded Supply: 4,906,633 ZEC]]></title>");
    expect(xml).toContain("<strong>Total Shielded Supply:</strong> 4,906,633 ZEC");
    // Same item id as before, so feed readers don't show the day twice.
    expect(xml).toContain("shielded-supply-12/23/2026</guid>");
  });

  it("publishes no figure when a pool file is missing", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const { "sapling_supply.json": _sapling, ...rest } = files;
    serve(rest);
    const xml = await (await GET()).text();
    expect(xml).not.toContain("Shielded Supply: ");
    expect(xml).toContain("https://zechub.wiki/dashboard");
  });
});
