// ---------- Mainnet block subsidy schedule ----------
// Halving() and BlockSubsidy() from the protocol spec § 7.8, as amended by
// ZIP 218 for NU7 (25-second blocks, a third of the subsidy, halvings every
// 5,040,000 blocks). Amounts are in zatoshi (1 ZEC = 100,000,000 zatoshi).
const SLOW_START_SHIFT = 10_000;
const BLOSSOM_ACTIVATION_HEIGHT = 653_600;
const NU7_ACTIVATION_HEIGHT = 3_543_405;
const PRE_BLOSSOM_HALVING_INTERVAL = 840_000;
const POST_BLOSSOM_HALVING_INTERVAL = 1_680_000;
const POST_NU7_HALVING_INTERVAL = 5_040_000;
const BLOSSOM_SPACING_RATIO = 2; // 150 s → 75 s
const NU7_SPACING_RATIO = 3; // 75 s → 25 s
const MAX_BLOCK_SUBSIDY_ZATS = 1_250_000_000; // 12.5 ZEC
export const SECOND_HALVING_HEIGHT = 2_726_400;

export function halving(height: number): number {
  if (height < SLOW_START_SHIFT) return 0;
  if (height < BLOSSOM_ACTIVATION_HEIGHT) {
    return Math.floor((height - SLOW_START_SHIFT) / PRE_BLOSSOM_HALVING_INTERVAL);
  }
  // BlossomAdjustment and NU7Adjustment are fractions; counting the earlier
  // blocks in the current block length keeps the sums exact integers.
  const preBlossom = (BLOSSOM_ACTIVATION_HEIGHT - SLOW_START_SHIFT) * BLOSSOM_SPACING_RATIO;
  if (height < NU7_ACTIVATION_HEIGHT) {
    return Math.floor((preBlossom + height - BLOSSOM_ACTIVATION_HEIGHT) / POST_BLOSSOM_HALVING_INTERVAL);
  }
  const preNu7 = (preBlossom + NU7_ACTIVATION_HEIGHT - BLOSSOM_ACTIVATION_HEIGHT) * NU7_SPACING_RATIO;
  return Math.floor((preNu7 + height - NU7_ACTIVATION_HEIGHT) / POST_NU7_HALVING_INTERVAL);
}

// Heights before Blossom (slow start, 150 s blocks) are not modelled here.
export function blockSubsidyZats(height: number): number {
  if (height < BLOSSOM_ACTIVATION_HEIGHT) throw new RangeError(`height ${height} is before Blossom`);
  const ratio = height < NU7_ACTIVATION_HEIGHT ? BLOSSOM_SPACING_RATIO : BLOSSOM_SPACING_RATIO * NU7_SPACING_RATIO;
  return Math.floor(MAX_BLOCK_SUBSIDY_ZATS / (ratio * 2 ** halving(height)));
}

// Simple issued-supply model: 10.5M ZEC by the first halving, 5.25M more by
// the second, then the block subsidy for every block below `height`, counted
// at 1.5625 ZEC before NU7 and 0.52083333 ZEC from NU7 on. It holds until the
// third halving.
export function issuedZec(height: number): number {
  if (height < SECOND_HALVING_HEIGHT || halving(height - 1) > 2) {
    throw new RangeError(`height ${height} is outside the second halving period`);
  }
  const preNu7Blocks = Math.min(height, NU7_ACTIVATION_HEIGHT) - SECOND_HALVING_HEIGHT;
  const postNu7Blocks = Math.max(0, height - NU7_ACTIVATION_HEIGHT);
  const zats =
    15_750_000 * 1e8 +
    preNu7Blocks * blockSubsidyZats(SECOND_HALVING_HEIGHT) +
    postNu7Blocks * blockSubsidyZats(NU7_ACTIVATION_HEIGHT);
  return zats / 1e8;
}
