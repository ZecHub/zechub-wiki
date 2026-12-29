export type NetworkRollout = {
  network: "Testnet" | "Mainnet";
  date: string;
} & (
  | { state: "activated"; activationHeight: number }
  | { state: "tentative"; activationHeight?: never }
);

export interface NetworkUpgrade {
  id: string;
  name: string;
  title?: string;
  networkRollout?: NetworkRollout[];
  sources?: { title: string; href: string }[];
  notice?: { message: string; guidance: string; links: { title: string; href: string }[] };
  comparison?: { label: string; before: string; after: string; explanation: string };
  subtitle: string;
  date: string;
  blockHeight: number | null;
  description: string;
  features: string[];
  zips: { number: number; title: string }[];
  privacyLevel: number; // 0-100
  privacyLabel: string;
  status: "past" | "current" | "future";
  eraColor: string; // HSL string for accent
  /**
   * Official upgrade logo, served from /content-images.
   * Only Sapling, Blossom, Heartwood and Canopy were ever given one on
   * z.cash/upgrade; the others intentionally have no logo.
   */
  logo?: string;
}

export const networkUpgrades: NetworkUpgrade[] = [
  {
    id: "genesis",
    name: "Genesis / Sprout",
    subtitle: "The Beginning of Private Money",
    date: "October 28, 2016",
    blockHeight: 0,
    description:
      "Zcash launched as the first cryptocurrency with zk-SNARK based shielded transactions. The Sprout circuit introduced private transfers using JoinSplit proofs, establishing the foundation for financial privacy on a public blockchain.",
    features: [
      "First zk-SNARK cryptocurrency",
      "Sprout shielded pool (JoinSplit)",
      "Equihash proof-of-work",
      "Founders' Reward (20% of block rewards)",
    ],
    zips: [],
    privacyLevel: 20,
    privacyLabel: "Basic Shielded",
    status: "past",
    eraColor: "140 55% 45%",
  },
  {
    id: "overwinter",
    name: "Overwinter",
    subtitle: "The First Planned Upgrade",
    date: "June 26, 2018",
    blockHeight: 347500,
    description:
      "The first network upgrade established the framework for future upgrades. It introduced transaction expiry and replay protection, proving Zcash could evolve safely.",
    features: [
      "Transaction expiry (default 20 blocks)",
      "Replay protection across upgrades",
      "Transaction version groups",
      "Upgrade activation mechanism",
    ],
    zips: [
      { number: 201, title: "Network Peer Management for Overwinter" },
      { number: 202, title: "Version 3 Transaction Format for Overwinter" },
      { number: 203, title: "Transaction Expiry" },
    ],
    privacyLevel: 25,
    privacyLabel: "Foundation Set",
    status: "past",
    eraColor: "180 50% 40%",
  },
  {
    id: "sapling",
    name: "Sapling",
    subtitle: "The Privacy Breakthrough",
    date: "October 29, 2018",
    blockHeight: 419200,
    description:
      "A monumental upgrade that replaced Sprout's slow proving with Groth16 proofs, making shielded transactions 100x faster and enabling mobile wallet support for the first time.",
    features: [
      "Groth16 zk-SNARKs (100x faster proofs)",
      "New shielded pool with jubjub curve",
      "Sapling payment addresses & keys",
      "Sapling addresses and viewing keys",
      "Mobile-friendly shielded transactions",
      "Jubjub elliptic curve",
      "Diversified addresses for privacy",
    ],
    zips: [
      { number: 200, title: "Network Upgrade Mechanism" },
      { number: 205, title: "Deployment of the Sapling Network Upgrade" },
      { number: 243, title: "Transaction Signature Validation for Sapling" },
    ],
    privacyLevel: 50,
    privacyLabel: "Efficient Privacy",
    status: "past",
    eraColor: "45 90% 50%",
    logo: "/content-images/upgrade-sapling.png",
  },
  {
    id: "blossom",
    name: "Blossom",
    subtitle: "Accelerating the Chain",
    date: "December 11, 2019",
    blockHeight: 653600,
    description:
      "Blossom doubled block production frequency from 150 seconds to 75 seconds, increasing throughput and reducing confirmation latency while maintaining the same issuance schedule.",
    features: [
      "Block time reduced to 75 seconds",
      "2x transaction throughput",
      "Adjusted block reward to maintain issuance",
      "Improved confirmation speed",
    ],
    zips: [
      { number: 206, title: "Deployment of the Blossom Network Upgrade" },
      { number: 208, title: "Shorter Block Target Spacing" },
      {
        number: 211,
        title: "Disabling Addition of New Value to the Sprout Chain Value Pool",
      },
    ],
    privacyLevel: 55,
    privacyLabel: "Faster Privacy",
    status: "past",
    eraColor: "330 60% 55%",
    logo: "/content-images/upgrade-blossom.png",
  },
  {
    id: "heartwood",
    name: "Heartwood",
    subtitle: "Mining Goes Private",
    date: "July 16, 2020",
    blockHeight: 903000,
    description:
      "Heartwood enabled shielded coinbase outputs, allowing miners to receive block rewards directly into shielded addresses. It also introduced FlyClient commitments to improve light client verification.",
    features: [
      "Shielded coinbase (miners paid privately)",
      "FlyClient block header commitments",
      "Improved light client verification",
      "Expanded protocol privacy coverage",
    ],
    zips: [
      { number: 213, title: "Shielded Coinbase" },
      { number: 221, title: "FlyClient - Consensus-Layer Changes" },
      { number: 250, title: "Deployment of the Heartwood Network Upgrade" },
    ],
    privacyLevel: 65,
    privacyLabel: "Deep Privacy",
    status: "past",
    eraColor: "15 70% 50%",
    logo: "/content-images/upgrade-heartwood.png",
  },
  {
    id: "canopy",
    name: "Canopy",
    subtitle: "Sustainable Funding",
    date: "November 18, 2020",
    blockHeight: 1046400,
    description:
      "Canopy replaced the original Founders' Reward with a new Dev Fund, allocating 20% of block rewards to ECC, Zcash Foundation, and community grants. Deprecated Sprout shielding to encourage migration.",
    features: [
      "First block reward halving",
      "Dev Fund: 20% of block rewards",
      "Dev Fund allocation - 7% ECC, 5% ZF, 8% Major Grants",
      "Deprecated Sprout value pool",
    ],
    zips: [
      { number: 214, title: "Consensus Rules for a Zcash Dev Fund" },
      { number: 251, title: "Deployment of the Canopy Network Upgrade" },
      { number: 1014, title: "Establishing a Dev Fund for Zcash" },
    ],
    privacyLevel: 70,
    privacyLabel: "Governed Privacy",
    status: "past",
    eraColor: "260 50% 55%",
    logo: "/content-images/upgrade-canopy.png",
  },
  {
    id: "nu5",
    name: "NU5 / Orchard",
    subtitle: "Trustless Privacy",
    date: "May 31, 2022",
    blockHeight: 1687104,
    description:
      "NU5 introduced the Orchard shielded pool and the Halo 2 proving system, eliminating trusted setup ceremonies. It also introduced Unified Addresses to simplify user interactions across transparent and shielded pools.",
    features: [
      "Halo 2: no trusted setup required",
      "Orchard shielded pool (Pallas/Vesta curves)",
      "Unified Addresses (one address, all pools)",
      "Transaction Authorization using RedPallas",
      "Non-malleable transaction IDs",
    ],
    zips: [
      { number: 224, title: "Orchard Shielded Protocol" },
      { number: 225, title: "Version 5 Transaction Format" },
      { number: 244, title: "Transaction Identifier Non-Malleability" },
      { number: 252, title: "Deployment of the NU5 Network Upgrade" },
      { number: 316, title: "Unified Addresses and Unified Viewing Keys" },
    ],
    privacyLevel: 85,
    privacyLabel: "Trustless Privacy",
    status: "past",
    eraColor: "280 60% 55%",
  },
  {
    id: "nu6",
    name: "NU6",
    subtitle: "Treasury Lockbox Era",
    date: "November 23, 2024",
    blockHeight: 2726400,
    description:
      "NU6 introduced the lockbox treasury system to manage post-Dev-Fund funding and aligned Zcash governance for long-term sustainability following the second halving.",
    features: [
      "Lockbox treasury funding model",
      "Revised development funding streams",
      "Second Zcash halving",
      "Updated funding governance rules",
    ],
    zips: [
      { number: 236, title: "Blocks Should Balance Exactly" },
      {
        number: 1015,
        title: "Block Subsidy Allocation for Non-Direct Development Funding",
      },
      { number: 2001, title: "Lockbox Funding Streams" },
      { number: 253, title: "Deployment of the NU6 Network Upgrade" },
    ],
    privacyLevel: 90,
    privacyLabel: "Sustainable Privacy",
    status: "past",
    eraColor: "45 100% 55%",
  },
  {
    id: "nu6_1",
    name: "NU6.1",
    subtitle: "Funding Governance Upgrade",
    date: "November 24, 2025",
    blockHeight: 3146400,
    description:
      "NU6.1 refined the treasury governance introduced in NU6 by enabling community and coinholder participation in funding decisions and implementing a one-time lockbox disbursement mechanism.",
    features: [
      "Community and coinholder funding model",
      "Deferred lockbox disbursement mechanism",
      "Extension of development funding rules",
      "Improved Orchard RPC reporting",
    ],
    zips: [
      { number: 255, title: "Deployment of the NU6.1 Network Upgrade" },
      { number: 271, title: "Deferred Dev Fund Lockbox Disbursement" },
      { number: 1016, title: "Community and Coinholder Funding Model" },
    ],
    privacyLevel: 92,
    privacyLabel: "Community-Governed Privacy",
    status: "past",
    eraColor: "60 95% 55%",
  },
  {
    id: "nu6_2",
    name: "NU6.2",
    subtitle: "Orchard Circuit Remediation",
    date: "June 3, 2026",
    blockHeight: 3364600,
    description:
      "NU6.2 was an emergency security upgrade that re-enabled the Orchard shielded pool with a corrected zero-knowledge proof circuit after a soundness vulnerability was identified and Orchard activity was temporarily suspended.",
    features: [
      "Emergency hard fork for Orchard shielded pool safety",
      "Corrected Orchard zero-knowledge proof circuit",
      "Re-enabled Orchard transactions after the temporary suspension",
      "Closed a soundness flaw that could have allowed counterfeit ZEC",
    ],
    zips: [],
    privacyLevel: 94,
    privacyLabel: "Restored Orchard Privacy",
    status: "past",
    eraColor: "50 95% 58%",
  },
  {
    id: "nu6_3",
    name: "NU6.3 / Ironwood",
    subtitle: "The Ironwood Shielded Pool",
    date: "July 28, 2026",
    blockHeight: 3428143,
    description:
      "NU6.3, named Ironwood, introduces a new Ironwood shielded pool and a public turnstile that audits value moving out of the corrected Orchard pool. It contains the earlier Orchard soundness bug and lets the community verify that the total supply of ZEC is honest.",
    features: [
      "New Ironwood shielded pool",
      "Public turnstile auditing the Orchard-to-Ironwood migration",
      "Orchard pool becomes spend-only",
      "Quantum-recoverable note format (ZIP 2005)",
    ],
    zips: [
      { number: 258, title: "Deployment of the NU6.3 Network Upgrade" },
      { number: 2005, title: "Ironwood Quantum Recoverability" },
    ],
    privacyLevel: 96,
    privacyLabel: "Audited Ironwood Pool",
    status: "past",
    eraColor: "28 90% 42%",
  },
  {
    id: "nu7",
    notice: {
      message: "Sprout holders: NU7 disables v4 transactions, which current Sprout transfers require. Remaining Sprout funds are unspendable. Review any recovery options promptly.",
      guidance: "Community-maintained guidance for supported wallets and recovery material; recovery is not guaranteed.",
      links: [
        { title: "ZecHub wallet recovery guide", href: "https://zechub.wiki/using-zcash/recovering-funds" },
        { title: "ZIP 2003 v4 transaction retirement", href: "https://zips.z.cash/zip-2003" },
      ],
    },
    name: "NU7",
    title: "NU7 — Shorter block intervals and network sustainability",
    subtitle: "Faster Blocks & Network Sustainability",
    date: "November 6, 2026",
    networkRollout: [
      { network: "Testnet", state: "activated", date: "October 4, 2026", activationHeight: 4465026 },
      // Block 3,543,405 was mined at 02:34 UTC on November 6 (the evening of November 5 in US time zones).
      { network: "Mainnet", state: "activated", date: "November 6, 2026", activationHeight: 3543405 },
    ],
    blockHeight: 3543405,
    comparison: {
      label: "Target block spacing",
      before: "75 seconds",
      after: "25 seconds",
      explanation:
        "Scheduled issuance over time is preserved by lowering each block subsidy and lengthening the halving interval.",
    },
    description:
      "NU7 reduced target block spacing to 25 seconds, added shielded action limits and the Network Sustainability Mechanism, began removing 60% of transaction fees from circulation, and disabled v4 transactions.",
    features: [
      "Shielded action limits and 25-second target block spacing (ZIP 218)",
      "Network Sustainability Mechanism (ZIP 237)",
      "Removal of 60% of transaction fees from circulation (ZIP 235)",
      "Disables v4 transactions; v5 and v6 remain valid (ZIP 2003)",
      "Funding-stream recipient operational address update (ZIP 2008)",
    ],
    zips: [
      { number: 259, title: "Deployment of the NU7 Network Upgrade (Draft)" },
      { number: 200, title: "Network Upgrade Mechanism" },
      { number: 201, title: "Network Peer Management mechanisms apply" },
      { number: 207, title: "Funding Streams (revision 2)" },
      { number: 214, title: "Consensus Rules for a Zcash Dev Fund (revision 3)" },
      { number: 218, title: "Consensus rules for block spacing and shielded action limits" },
      { number: 235, title: "Remove 60% of Transaction Fees From Circulation" },
      { number: 237, title: "Network Sustainability Mechanism" },
      { number: 2003, title: "Deprecate v4 transactions" },
      { number: 2008, title: "Update to FS_FPF_ZCG_H3 address list" },
    ],
    sources: [
      {
        title: "Zcash Foundation NU7 rollout update",
        href: "https://forum.zcashcommunity.com/t/zf-engineering-update-21-september-5-october-2026/58059",
      },
    ],
    privacyLevel: 98,
    privacyLabel: "Sustainable Privacy",
    status: "past",
    eraColor: "265 70% 52%",
  },
  {
    id: "nu8",
    name: "NU8",
    title: "NU8 — Post-quantum transparent addresses",
    subtitle: "Post-Quantum Transparent (Bonsai) & Sapling Freeze",
    date: "December 17, 2026",
    networkRollout: [
      { network: "Testnet", state: "activated", date: "December 11, 2026", activationHeight: 4726000 },
      { network: "Mainnet", state: "activated", date: "December 17, 2026", activationHeight: 3685000 },
    ],
    blockHeight: 3685000,
    description:
      "NU8 introduces Zcash’s first post-quantum protections for transparent addresses via the hash-based Bonsai signature scheme, activates the extensible v7 transaction format, freezes new deposits into the Sapling pool, and redirects the 8% ZCG funding stream into a Future Dev & Legal Defense Fund lockbox.",
    features: [
      "Post-quantum transparent (Bonsai) addresses (ZIPs 273 + 274)",
      "Extensible v7 transaction format with explicit fees (ZIPs 248 + 2002)",
      "Disable new deposits into Sapling pool (ZIP 219); existing funds remain spendable",
      "Redirect 8% ZCG stream + 50k ZEC to Future Dev & Legal Defense Fund / NSM (ZIP 1018)",
      "New consensus branch ID (0x42E13092)",
    ],
    zips: [
      { number: 280, title: "Deployment of the NU8 Network Upgrade" },
      { number: 219, title: "Disabling Addition of New Value to the Sapling Chain Value Pool" },
      { number: 248, title: "Extensible Transaction Format" },
      { number: 273, title: "Post-Quantum Transparent Protocol" },
      { number: 274, title: "Bonsai: A Post-Quantum Transparent Signature Scheme" },
      { number: 1018, title: "Future Dev and Legal Defense Fund Lockbox" },
      { number: 2002, title: "Explicit Transaction Fees" },
    ],
    sources: [
      {
        title: "Zcash Foundation / Shielded Labs NU8 update",
        href: "https://forum.zcashcommunity.com/t/nu8-updates/60063",
      },
      {
        title: "ZIP 280",
        href: "https://zips.z.cash/zip-0280",
      },
    ],
    privacyLevel: 99,
    privacyLabel: "Post-Quantum Foundations",
    status: "current",
    eraColor: "280 70% 50%",
  },
];
