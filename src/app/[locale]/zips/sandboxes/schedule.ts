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

// BlossomAdjustment and NU7Adjustment are fractions; counting the earlier
// blocks in the current block length keeps the sums exact integers.
const PRE_BLOSSOM = (BLOSSOM_ACTIVATION_HEIGHT - SLOW_START_SHIFT) * BLOSSOM_SPACING_RATIO;
const PRE_NU7 = (PRE_BLOSSOM + NU7_ACTIVATION_HEIGHT - BLOSSOM_ACTIVATION_HEIGHT) * NU7_SPACING_RATIO;

export function halving(height: number): number {
  if (height < SLOW_START_SHIFT) return 0;
  if (height < BLOSSOM_ACTIVATION_HEIGHT) {
    return Math.floor((height - SLOW_START_SHIFT) / PRE_BLOSSOM_HALVING_INTERVAL);
  }
  if (height < NU7_ACTIVATION_HEIGHT) {
    return Math.floor((PRE_BLOSSOM + height - BLOSSOM_ACTIVATION_HEIGHT) / POST_BLOSSOM_HALVING_INTERVAL);
  }
  return Math.floor((PRE_NU7 + height - NU7_ACTIVATION_HEIGHT) / POST_NU7_HALVING_INTERVAL);
}

// Heights before Blossom (slow start, 150 s blocks) are not modelled here.
export function blockSubsidyZats(height: number): number {
  if (height < BLOSSOM_ACTIVATION_HEIGHT) throw new RangeError(`height ${height} is before Blossom`);
  const ratio = height < NU7_ACTIVATION_HEIGHT ? BLOSSOM_SPACING_RATIO : BLOSSOM_SPACING_RATIO * NU7_SPACING_RATIO;
  return Math.floor(MAX_BLOCK_SUBSIDY_ZATS / (ratio * 2 ** halving(height)));
}

// First height after `height` (from Blossom on) where the subsidy can change:
// the next halving, or NU7 activation.
function nextSubsidyChange(height: number): number {
  const next = halving(height) + 1;
  if (height < NU7_ACTIVATION_HEIGHT) {
    const nextHalving = next * POST_BLOSSOM_HALVING_INTERVAL - PRE_BLOSSOM + BLOSSOM_ACTIVATION_HEIGHT;
    return Math.min(nextHalving, NU7_ACTIVATION_HEIGHT);
  }
  return next * POST_NU7_HALVING_INTERVAL - PRE_NU7 + NU7_ACTIVATION_HEIGHT;
}

// Scheduled issuance of the blocks from `from` up to, not including, `to`,
// summed exactly one stretch of equal subsidy at a time.
export function scheduledIssuanceZats(from: number, to: number): number {
  let total = 0;
  for (let h = from; h < to; ) {
    const end = Math.min(to, nextSubsidyChange(h));
    total += (end - h) * blockSubsidyZats(h);
    h = end;
  }
  return total;
}

// Simple issued-supply model: 10.5M ZEC by the first halving, 5.25M more by
// the second, then the scheduled subsidy of every block below `height`
// (1.5625 ZEC before NU7, 0.52083333 ZEC from NU7, halving every 5,040,000
// blocks from block 6,132,390). Like the schedule, it leaves out NSM
// reissuance (ZIP 237).
export function issuedZec(height: number): number {
  if (height < SECOND_HALVING_HEIGHT) {
    throw new RangeError(`height ${height} is before the second halving`);
  }
  return (15_750_000 * 1e8 + scheduledIssuanceZats(SECOND_HALVING_HEIGHT, height)) / 1e8;
}
