export type PoolType = "transparent" | "sapling" | "orchard" | "ironwood";

export interface PoolData {
  type: PoolType;
  name: string;
  description: string;
  exampleAddress: string;
  addressPrefix: string;
  privacyLevel: "none" | "partial" | "full";
  color: string;
  glowColor: string;
}

export const POOLS: Record<PoolType, PoolData> = {
  transparent: {
    type: "transparent",
    name: "Transparent",
    description:
      "Like Bitcoin - all transaction details are publicly visible on the blockchain.",
    exampleAddress: "t1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU",
    addressPrefix: "t1",
    privacyLevel: "none",
    color: "pool-transparent",
    glowColor: "pool-transparent-glow",
  },
  sapling: {
    type: "sapling",
    name: "Sapling",
    description:
      "Shielded transactions with zero-knowledge proofs. Sender, receiver, and amount are encrypted. Exit-only since NU8: funds can be spent, but no new value can enter.",
    exampleAddress:
      "zs1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngh9sly",
    addressPrefix: "zs1",
    privacyLevel: "partial",
    color: "pool-sapling",
    glowColor: "pool-sapling-glow",
  },
  orchard: {
    type: "orchard",
    name: "Orchard",
    description:
      "The previous primary shielded pool, with enhanced privacy and now spend-only. Uses Unified Addresses for maximum anonymity.",
    exampleAddress: "u1rl84p7l9xq3cxu2yh2cks9v8qcgrpf25h4hgn0...unified",
    addressPrefix: "u1",
    privacyLevel: "full",
    color: "pool-orchard",
    glowColor: "pool-orchard-glow",
  },
  ironwood: {
    type: "ironwood",
    name: "Ironwood",
    description:
      "Zcash Ironwood (NU6.3) is the latest and  critical network upgrade that replaced the vulnerable Orchard shielded pool with a new, formally verified pool to eliminate the risk of undetectable counterfeiting ",
    exampleAddress: "u1rl84p7l9xq3cxu2yh2cks9v8qcgrpf25h4hgn0...unified",
    addressPrefix: "u1",
    privacyLevel: "full",
    color: "pool-orchard",
    glowColor: "pool-orchard-glow",
  },
};

export interface Stage {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  type:
    | "intro"
    | "pool"
    | "transaction"
    | "comparison"
    | "ironwood-why"
    | "ironwood-turnstile"
    | "ironwood-migration"
    | "ironwood-audit";
  focusPool?: PoolType;
  transactionFrom?: PoolType;
  transactionTo?: PoolType;
  amount?: string;
}

export const IRONWOOD_STAGE_TYPES: Stage["type"][] = [
  "ironwood-why",
  "ironwood-turnstile",
  "ironwood-migration",
  "ironwood-audit",
];

export const STAGES: Stage[] = [
  {
    id: 0,
    title: "Understanding Privacy Pools",
    subtitle: "Introduction",
    description:
      "Explore how Zcash provides financial privacy through its innovative shielded pool technology.",
    type: "intro",
  },
  {
    id: 1,
    title: "Transparent Addresses",
    subtitle: "t-addresses",
    description:
      "Public transactions similar to Bitcoin. All details visible on the blockchain.",
    type: "pool",
    focusPool: "transparent",
  },
  {
    id: 2,
    title: "Sapling Addresses",
    subtitle: "z-addresses (zs1...)",
    description:
      "An older shielded pool, exit-only since NU8. Funds can be spent, but no new value can enter.",
    type: "pool",
    focusPool: "sapling",
  },
  {
    id: 3,
    title: "Orchard Protocol",
    subtitle: "Unified Addresses (u1...)",
    description:
      "The previous main shielded pool, spend-only since Ironwood (NU6.3).",
    type: "pool",
    focusPool: "orchard",
  },
  {
    id: 4,
    title: "Ironwood Protocol",
    subtitle: "Unified Addresses (u1...)",
    description: POOLS["ironwood"].description,
    type: "pool",
    focusPool: POOLS["ironwood"].type,
  },
  {
    id: 5,
    title: "Why Ironwood Exists",
    subtitle: "NU6.3 · Activated 28 July 2026",
    description:
      "A soundness bug in the Orchard circuit meant nobody could independently verify the shielded supply. Ironwood is the fix.",
    type: "ironwood-why",
  },
  {
    id: 6,
    title: "Shielding Transaction",
    subtitle: "Transparent → Shielded",
    description:
      "Move funds from transparent to shielded pool. Source is visible, but destination is hidden.",
    type: "transaction",
    transactionFrom: "transparent",
    transactionTo: "ironwood",
    amount: "1.5 ZEC",
  },
  {
    id: 7,
    title: "Transaction Privacy Matrix",
    subtitle: "Understanding the Nuances",
    description:
      "Privacy depends on transaction type. Compare what is visible across all possible transaction combinations.",
    type: "comparison",
  },

  {
    id: 8,
    title: "The Turnstile",
    subtitle: "Counting without looking inside",
    description:
      "A public checkpoint that reveals how much value leaves a pool, while sender and receiver stay private.",
    type: "ironwood-turnstile",
  },
  {
    id: 9,
    title: "Orchard → Ironwood Migration",
    subtitle: "Pool migration flow",
    description:
      "Watch funds cross the turnstile, and compare an immediate migration with a privacy-preserving scheduled one.",
    type: "ironwood-migration",
  },
  {
    id: 10,
    title: "Supply Audit Logic",
    subtitle: "Proving nothing was counterfeited",
    description:
      "Because the turnstile caps outflows, the community can bound the supply that can ever leave Orchard.",
    type: "ironwood-audit",
  },
];
