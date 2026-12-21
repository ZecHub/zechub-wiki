import { blockSubsidyZats, halving, issuedZec, scheduledIssuanceZats } from "../schedule";
import { BLOCK_SUBSIDY_ZEC, ISSUED_NOW_ZEC, NEXT_HALVING_HEIGHT, SNAPSHOT_HEIGHT } from "../shared";

// Expected values follow ZIP 218 ("Halving interval and block subsidy"):
// NU7 activated on Mainnet at 3,543,405; from there a halving period is
// 5,040,000 blocks and the subsidy is a sixth of 12.5 ZEC per halving step.
describe("mainnet halving schedule after NU7", () => {
  it.each([
    ["last block before the second halving", 2_726_399, 1, 312_500_000],
    ["second halving", 2_726_400, 2, 156_250_000],
    ["last pre-NU7 block", 3_543_404, 2, 156_250_000],
    ["first NU7 block", 3_543_405, 2, 52_083_333],
    ["last block before the third halving", 6_132_389, 2, 52_083_333],
    ["third halving", 6_132_390, 3, 26_041_666],
    ["last block before the fourth halving", 11_172_389, 3, 26_041_666],
    ["fourth halving", 11_172_390, 4, 13_020_833],
  ])("%s (block %i): halving %i, %i zatoshi", (_name, height, h, zats) => {
    expect(halving(height)).toBe(h);
    expect(blockSubsidyZats(height)).toBe(zats);
  });

  it("keeps the pre-Blossom and Blossom cases of Halving()", () => {
    expect(halving(9_999)).toBe(0);
    expect(halving(653_599)).toBe(0);
    expect(halving(1_046_399)).toBe(0);
    expect(halving(1_046_400)).toBe(1);
  });
});

describe("issued supply model", () => {
  it("counts the pre-NU7 and post-NU7 stretches separately", () => {
    expect(issuedZec(2_726_400)).toBe(15_750_000);
    // 817,005 blocks at 1.5625 ZEC between the second halving and NU7
    expect(issuedZec(3_543_405)).toBe(17_026_570.3125);
    // then 0.52083333 ZEC per block
    expect(issuedZec(3_543_406)).toBe(17_026_570.83333333);
    expect(issuedZec(3_699_000)).toBe(17_107_609.37448135);
  });

  it("refuses heights before the second halving", () => {
    expect(() => issuedZec(2_726_399)).toThrow(RangeError);
  });

  it("continues past the third halving at the halved subsidy", () => {
    const zats = (h: number) => Math.round(issuedZec(h) * 1e8);
    expect(zats(6_132_391) - zats(6_132_390)).toBe(26_041_666);
    // 17 years of 25-second blocks after the snapshot
    expect(issuedZec(3_699_000 + 17 * 1_261_440)).toBe(20_798_537.98033725);
  });
});

describe("scheduled issuance between two heights", () => {
  const blockByBlock = (from: number, to: number) => {
    let sum = 0;
    for (let h = from; h < to; h++) sum += blockSubsidyZats(h);
    return sum;
  };

  it.each([
    ["across NU7", 3_540_000, 3_550_000],
    ["across the third halving", 6_100_000, 6_200_000],
    ["over 17 years from the snapshot", 3_699_000, 3_699_000 + 17 * 1_261_440],
  ])("%s equals the block-by-block sum", (_name, from, to) => {
    expect(scheduledIssuanceZats(from, to)).toBe(blockByBlock(from, to));
  });

  it("is zero for an empty range", () => {
    expect(scheduledIssuanceZats(6_132_390, 6_132_390)).toBe(0);
  });
});

describe("sandbox snapshot constants", () => {
  it("use a post-NU7 snapshot and the third halving", () => {
    expect(SNAPSHOT_HEIGHT).toBeGreaterThanOrEqual(3_543_405);
    expect(halving(NEXT_HALVING_HEIGHT - 1)).toBe(2);
    expect(halving(NEXT_HALVING_HEIGHT)).toBe(3);
    expect(BLOCK_SUBSIDY_ZEC).toBe(0.52083333);
    expect(ISSUED_NOW_ZEC).toBe(issuedZec(SNAPSHOT_HEIGHT));
  });
});
