// Mainnet block subsidy and its split, as shown by the visualizers.
// Subsidy: ZIP 218 divided 1.5625 ZEC by three at NU7 (block 3,543,405).
// Split: since NU8 (block 3,685,000) ZIP 1018 sends the former 8% Zcash
// Community Grants stream to the Future Dev and Legal Defense Fund Lockbox.
// Both hold until the third halving (block 6,132,390).
export const BLOCK_SUBSIDY_ZEC = "0.52083333";

export const SUBSIDY_SPLIT = {
  miners: 80,
  futureDevLockbox: 8,
  deferredLockbox: 12,
} as const;
