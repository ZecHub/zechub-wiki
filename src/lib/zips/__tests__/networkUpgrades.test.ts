import { getNetworkUpgrades, primaryUpgrade } from "@/app/[locale]/zips/networkUpgrades";

describe("ZIP to network upgrade table", () => {
  it.each([
    [143, ["overwinter"]], // ZIP 201
    [207, ["canopy", "nu6", "nu7", "nu8"]], // ZIP 251, ZIP 253, ZIP 259, ZIP 280
    [211, ["canopy"]], // ZIP 251
    [212, ["canopy"]], // ZIP 251
    [214, ["canopy", "nu6", "nu6_1", "nu7", "nu8"]], // status line of ZIP 214
    [215, ["canopy"]], // ZIP 251
    [216, ["nu5"]], // ZIP 252
    [239, ["nu5", "nu8"]], // ZIP 252, ZIP 280
  ])("ZIP %i follows its deployment ZIPs", (zip, upgrades) => {
    expect(getNetworkUpgrades(zip)).toEqual(upgrades);
  });

  it("the latest upgrade stays the primary one", () => {
    expect(primaryUpgrade(207)).toBe("nu8");
    expect(primaryUpgrade(239)).toBe("nu8");
  });
});
