import {
  computeStats,
  getColorForIndex,
  topGrantees,
  totalGrantees,
} from "../helpers";
import { parseReponseData } from "../parseReponseData";
import { transformGrantData } from "../transformGrantData";

function grantsFromSheet(rows: string[][]) {
  return transformGrantData(
    parseReponseData([["Project", "Grantee", "Amount (USD)"], ...rows]),
  );
}

describe("ZCG grantee chart and count", () => {
  it("combines case variants across projects before ranking and limiting", () => {
    const grants = grantsFromSheet([
      ["Wallet", "NightHawk", "$591,986"],
      ["Another grant", "Other team", "$700,000"],
      ["Infrastructure", "Nighthawk", "$551,000"],
    ]);

    expect(topGrantees(grants, 1)).toEqual([
      { name: "NightHawk", amount: 1142986, fill: getColorForIndex(0) },
    ]);
    expect(totalGrantees(grants)).toBe(2);
    expect(grants.map((grant) => grant.grantee)).toEqual([
      "NightHawk",
      "Other team",
      "Nighthawk",
    ]);
  });

  it("uses the most common casing even when the first grant is an outlier", () => {
    const grants = grantsFromSheet([
      ["First", "NIGHTHAWK", "$300"],
      ["Second", "Nighthawk", "$20"],
      ["Third", "Nighthawk", "$15"],
    ]);

    for (const order of [grants, [...grants].reverse()]) {
      expect(topGrantees(order)).toEqual([
        { name: "Nighthawk", amount: 335, fill: getColorForIndex(0) },
      ]);
      expect(totalGrantees(order)).toBe(1);
    }
  });

  it("breaks casing ties consistently regardless of sheet order", () => {
    const grants = grantsFromSheet([
      ["First", "Nighthawk", "$551,000"],
      ["Second", "NightHawk", "$591,986"],
    ]);

    expect(topGrantees(grants)).toEqual(topGrantees([...grants].reverse()));
    expect(topGrantees(grants)[0].name).toBe("NightHawk");
  });

  it("skips unnamed recipients without removing their grants from totals", () => {
    const grants = grantsFromSheet([
      ["Missing", "", "$300"],
      ["Whitespace", "   ", "$200"],
      ["Named", " Team A ", "$15"],
      ["Second", "team a", "$5"],
      ["Different", "Team AB", "$10"],
    ]);

    expect(topGrantees(grants)).toEqual([
      { name: "Team A", amount: 20, fill: getColorForIndex(0) },
      { name: "Team AB", amount: 10, fill: getColorForIndex(1) },
    ]);
    expect(totalGrantees(grants)).toBe(2);
    expect(computeStats(grants)).toMatchObject({
      totalGrants: 5,
      totalAmountUSD: 530,
    });
  });
});
