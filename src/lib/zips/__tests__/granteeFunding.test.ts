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
