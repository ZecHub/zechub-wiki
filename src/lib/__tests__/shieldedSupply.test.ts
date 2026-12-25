import fs from "node:fs";
import path from "node:path";
import {
  latestShieldedSupply,
  lockboxByDay,
  shieldedSupplyByDay,
  valueNear,
  type PoolFiles,
} from "@/lib/chart/shieldedSupply";

const pool = (...rows: [close: string, supply: number][]) =>
  rows.map(([close, supply]) => ({ close, supply }));

// Real rows of the four pool files. There are none for 3, 4 and 5 December.
const pools = {
  sprout: pool(["12/02/2026", 12224], ["12/06/2026", 12224], ["12/20/2026", 12224]),
  sapling: pool(["12/02/2026", 258438], ["12/06/2026", 256258], ["12/20/2026", 247279]),
  orchard: pool(["12/02/2026", 312908], ["12/06/2026", 311298], ["12/20/2026", 234432]),
  ironwood: pool(["12/02/2026", 4290773], ["12/06/2026", 4351109], ["12/20/2026", 4420997]),
};

describe("shielded supply from the daily pool files", () => {
  it("is Sprout, Sapling, Orchard and Ironwood added up", () => {
    // 4,998,933 in the weekly file, which has 84,047 ZEC of lockbox in it.
    expect(valueNear(shieldedSupplyByDay(pools), "2026/12/20")).toBe(4914932);
  });

  it("uses the last row of a day that has several", () => {
    const twice = {
      ...pools,
      ironwood: pool(["12/20/2026", 4420742], ["12/20/2026", 4420997]),
    };
    expect(valueNear(shieldedSupplyByDay(twice), "2026/12/20")).toBe(4914932);
  });

  it("takes the closest day when the date itself has no row", () => {
    const byDay = shieldedSupplyByDay(pools);
    // 5 December: the 6th is one day away, the 2nd (4,874,343) three.
    expect(valueNear(byDay, "2026/12/05")).toBe(4930889);
    expect(valueNear(byDay, "2026/12/03")).toBe(4874343);
  });

  it("gives nothing when the closest day is more than three days away", () => {
    expect(valueNear(shieldedSupplyByDay(pools), "2026/12/13")).toBeNull();
  });

  it("reads all four pools on the same day", () => {
    // The files are uploaded one by one. If 1,000 ZEC moves from Sapling to
    // Ironwood and only Ironwood's file is new, it must not count twice.
    const halfUploaded = {
      ...pools,
      ironwood: [...pools.ironwood, ...pool(["12/21/2026", 4421997])],
    };
    const byDay = shieldedSupplyByDay(halfUploaded);
    expect(valueNear(byDay, "2026/12/21")).toBe(4914932);
    expect(latestShieldedSupply(halfUploaded)).toEqual({
      close: "12/20/2026",
      supply: 4914932,
    });
  });

  it("counts a pool as empty before its first ZEC, even on days its file skips", () => {
    const beforeIronwood = {
      sprout: pool(["03/28/2026", 25424]),
      sapling: pool(["03/28/2026", 615225]),
      orchard: pool(["03/28/2026", 4509353]),
      ironwood: pool(["03/27/2026", 0], ["03/29/2026", 0], ["07/28/2026", 12]),
    };
    expect(valueNear(shieldedSupplyByDay(beforeIronwood), "2026/03/28")).toBe(5150002);
  });

  it("tells a pool that was not open yet from a file that starts late", () => {
    const march = {
      sprout: pool(["03/28/2026", 25424]),
      sapling: pool(["03/28/2026", 615225]),
      orchard: pool(["03/28/2026", 4509353]),
    };
    const opensLater = { ...march, ironwood: pool(["07/28/2026", 0], ["07/28/2026", 12]) };
    const startsLate = { ...march, ironwood: pool(["07/28/2026", 12]) };
    expect(valueNear(shieldedSupplyByDay(opensLater), "2026/03/28")).toBe(5150002);
    expect(valueNear(shieldedSupplyByDay(startsLate), "2026/03/28")).toBeNull();
  });

  it.each(["sprout", "sapling", "orchard", "ironwood"] as const)(
    "gives nothing when the %s file did not load, not a total without it",
    (missing) => {
      for (const notLoaded of [[], null]) {
        const incomplete = { ...pools, [missing]: notLoaded };
        expect(valueNear(shieldedSupplyByDay(incomplete), "2026/12/20")).toBeNull();
        expect(latestShieldedSupply(incomplete)).toBeNull();
      }
    },
  );

  it("skips rows it cannot read", () => {
    const broken = {
      ...pools,
      sapling: [
        ...pools.sapling,
        { close: "12/20/2026", supply: "n/a" as unknown as number },
        { close: undefined as unknown as string, supply: 5 },
      ],
    };
    expect(valueNear(shieldedSupplyByDay(broken), "2026/12/20")).toBe(4914932);
    expect(valueNear(shieldedSupplyByDay(pools), "")).toBeNull();
  });
});

describe("lockbox from its own daily file", () => {
  it("reads the balance on the date asked for", () => {
    const byDay = lockboxByDay([
      { Date: "12/12/2026", lockbox: 82383.69, coinholders_fund: 70862.87 },
      { Date: "12/12/2026", lockbox: 82447.69, coinholders_fund: 70862.87 },
      { Date: "12/20/2026", lockbox: 84175.69, coinholders_fund: 70862.87, fdldf: 591.71 },
    ]);
    expect(valueNear(byDay, "2026/12/12")).toBe(82447.69);
    expect(valueNear(byDay, "2026/12/20")).toBe(84175.69);
  });
});

describe("the files in public/data/zcash", () => {
  const read = (name: string) =>
    JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "public/data/zcash", name), "utf8"),
    );
  const files: PoolFiles = {
    sprout: read("sprout_supply.json"),
    sapling: read("sapling_supply.json"),
    orchard: read("orchard_supply.json"),
    ironwood: read("ironwood_supply.json"),
  };

  // Sprout + Sapling + Orchard + Ironwood at the end of the UTC day, from a node:
  // https://api.zecblock.com/v1/shielded-pools/history?period=all
  // The pool files are read at another hour, hence the 5,000 ZEC of room (0.1%).
  it.each([
    ["2026/09/13", 4895284],
    ["2026/10/18", 4960399],
    ["2026/11/21", 4934929],
    ["2026/11/28", 4880460],
    ["2026/12/05", 4930168],
    ["2026/12/12", 4931652],
    ["2026/12/20", 4914800],
  ])("agree with the chain on %s", (date, onChain) => {
    const shown = valueNear(shieldedSupplyByDay(files), date);
    expect(Math.abs((shown ?? 0) - onChain)).toBeLessThan(5000);
  });
});
