import type { WalletFilterCategory } from "../walletFilterInfo";
import {
  buildWalletFilterSearch,
  parseWalletFilters,
  toWalletFilterToken,
} from "../walletFilterUrl";

const DISPLAY_VALUES: Partial<Record<WalletFilterCategory, string[]>> = {
  Devices: ["Mobile"],
  Features: ["Voting", "Swaps", "TEX Address"],
  Source: ["Open Source"],
  "Network Upgrades": ["NU7", "NU8"],
};

const resolveValue = (
  category: WalletFilterCategory,
  value: string,
): string | undefined => {
  const options = DISPLAY_VALUES[category] ?? [];
  const token = toWalletFilterToken(value).toLowerCase();

  return options.find(
    (option) =>
      option.toLowerCase() === value.toLowerCase() ||
      toWalletFilterToken(option).toLowerCase() === token,
  );
};

describe("toWalletFilterToken", () => {
  it.each([
    ["Network Upgrades", "networkUpgrades"],
    ["Open Source", "openSource"],
    ["TEX Address", "texAddress"],
    ["MultiSignature", "multiSignature"],
    ["Cross-chain Swaps", "crossChainSwaps"],
    ["NU7", "nu7"],
    ["NU6.3", "nu6.3"],
    ["macOS", "macOS"],
    ["iOS", "iOS"],
  ])("turns %s into %s", (value, expected) => {
    expect(toWalletFilterToken(value)).toBe(expected);
  });
});

describe("parseWalletFilters", () => {
  it("reads camelCase filter params", () => {
    expect(
      parseWalletFilters(
        "?filter=features:voting&filter=networkUpgrades:nu7",
        resolveValue,
      ).sort(),
    ).toEqual(["Features:Voting", "Network Upgrades:NU7"].sort());
  });

  it("reads comma-separated filters and friendly aliases", () => {
    expect(
      parseWalletFilters(
        "?filter=features:voting,source:openSource&device=mobile&nu=nu7&feature=swaps",
        resolveValue,
      ).sort(),
    ).toEqual(
      [
        "Features:Voting",
        "Source:Open Source",
        "Devices:Mobile",
        "Network Upgrades:NU7",
        "Features:Swaps",
      ].sort(),
    );
  });

  it("accepts display values as well as tokens", () => {
    expect(
      parseWalletFilters(
        "?feature=Voting&filter=Features:TEX%20Address",
        resolveValue,
      ).sort(),
    ).toEqual(["Features:Voting", "Features:TEX Address"].sort());
  });

  it("ignores malformed entries, unknown categories and duplicates", () => {
    expect(
      parseWalletFilters(
        "?filter=voting&filter=Bogus:Value&filter=features:voting&feature=Voting",
        resolveValue,
      ),
    ).toEqual(["Features:Voting"]);
  });

  it("returns an empty list when there are no filter params", () => {
    expect(parseWalletFilters("?foo=bar", resolveValue)).toEqual([]);
  });
});

describe("buildWalletFilterSearch", () => {
  it("writes camelCase filter params with literal colons and removes aliases", () => {
    const search = buildWalletFilterSearch("?device=Mobile&foo=bar", [
      "Network Upgrades:NU7",
      "Features:Voting",
    ]);

    expect(search).toBe("foo=bar&filter=features:voting&filter=networkUpgrades:nu7");
    expect(search).not.toContain("%3A");
    expect(search).not.toContain("+");
  });

  it("keeps dots and never encodes spaces into filter values", () => {
    const search = buildWalletFilterSearch("", ["Features:TEX Address"]);

    expect(search).toBe("filter=features:texAddress");
    expect(search).not.toContain("%20");
  });

  it("clears the filter params when no filters are active", () => {
    expect(
      buildWalletFilterSearch("?filter=features:voting&device=Mobile", []),
    ).toBe("");
  });
});
