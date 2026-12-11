import {
  buildWalletFilterSearch,
  parseWalletFilters,
} from "../walletFilterUrl";

describe("parseWalletFilters", () => {
  it("reads canonical filter params", () => {
    expect(
      parseWalletFilters(
        "?filter=Features:Voting&filter=Network%20Upgrades:NU7",
      ).sort(),
    ).toEqual(["Features:Voting", "Network Upgrades:NU7"].sort());
  });

  it("reads comma-separated filters and friendly aliases", () => {
    expect(
      parseWalletFilters(
        "?filter=Features:Voting,Source:Open%20Source&device=mobile&nu=nu7&feature=Swaps",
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

  it("ignores malformed entries, unknown categories and duplicates", () => {
    expect(
      parseWalletFilters(
        "?filter=Voting&filter=Bogus:Value&filter=features:Voting&feature=Voting",
      ),
    ).toEqual(["Features:Voting"]);
  });

  it("returns an empty list when there are no filter params", () => {
    expect(parseWalletFilters("?foo=bar")).toEqual([]);
  });
});

describe("buildWalletFilterSearch", () => {
  it("writes canonical, sorted filter params and removes aliases", () => {
    expect(
      buildWalletFilterSearch("?device=Mobile&foo=bar", [
        "Network Upgrades:NU7",
        "Features:Voting",
      ]),
    ).toBe("foo=bar&filter=Features%3AVoting&filter=Network+Upgrades%3ANU7");
  });

  it("clears the filter params when no filters are active", () => {
    expect(
      buildWalletFilterSearch("?filter=Features:Voting&device=Mobile", []),
    ).toBe("");
  });
});
