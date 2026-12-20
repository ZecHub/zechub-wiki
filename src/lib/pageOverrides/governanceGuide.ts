// Zcash Governance (zcash-community/zcash-governance).
// Updated for NU8 (Mainnet block 3,685,000, 17 December 2026).
// ZIP 1018 ends the ZCG 8% stream at NU8 activation and redirects that 8% into the
// Future Dev and Legal Defense Fund Lockbox until the third halving (block 6,132,390).
// The 12% Coinholder-Controlled Fund (ZIP 1016) is unchanged.
// Anchors match the current source headings. If any are missing, the original is returned.

const MODEL = [
  "### Current model (since NU8, 17 December 2026, block 3,685,000)",
  "",
  "Each block's new ZEC is split as follows:",
  "",
  "| Recipient | Share | What it funds |",
  "|--|--|--|",
  "| Miners | 80% | Direct block reward to miners |",
  "| Future Dev and Legal Defense Fund Lockbox | 8% | Accrues for future development and legal defense. No disbursement mechanism is defined yet ([ZIP 1018](https://zips.z.cash/zip-1018)). |",
  "| Coinholder-Controlled Fund | 12% | Ecosystem grants under the rules of ZIP 1016. Continues until the third halving. |",
  "",
  "**Before NU6 (2020 to November 2024):** 20% of every block subsidy went to development organizations.",
  "",
  "- 7% → Electric Coin Company (ECC) / Bootstrap Project",
  "- 5% → Zcash Foundation (ZF)",
  "- 8% → Major Grants (now Zcash Community Grants)",
  "",
  "### How the funding model evolved",
  "",
  "- **NU6 (November 2024, [ZIP 1015](https://zips.z.cash/zip-1015)):** ended the original fund and created the 8% ZCG stream and the 12% deferred lockbox stream.",
  "- **NU6.1 (November 2025, [ZIP 1016](https://zips.z.cash/zip-1016)):** turned the 12% stream into the Coinholder-Controlled Fund, seeded with the lockbox contents.",
  "- **NU7 (November 2026, [ZIP 214](https://zips.z.cash/zip-0214) rev 3):** moved both end heights to block 6,132,390 to account for 25-second blocks, and updated the ZCG address list ([ZIP 2008](https://zips.z.cash/zip-2008)).",
  "- **NU8 (17 December 2026, block 3,685,000, [ZIP 1018](https://zips.z.cash/zip-1018)):** ended the ZCG 8% stream. From that height until the third halving the same 8% accrues to the Future Dev and Legal Defense Fund Lockbox. Also directs a one-time 50,000 ZEC removal from ZCG into the Network Sustainability Mechanism.",
  "",
  "The 12% Coinholder-Controlled Fund continues under ZIP 1016 until block 6,132,390. How the new lockbox will be disbursed is not yet specified; see [zips.z.cash](https://zips.z.cash) for the current status of ZIP 1018.",
  "",
].join("\n");

const FUTURE = [
  "### The Coinholder-Controlled Fund and the new lockbox",
  "",
  "- 12% of each block's new ZEC continues to go to the Coinholder-Controlled Fund under [ZIP 1016](https://zips.z.cash/zip-1016). It was seeded with the former deferred lockbox and runs until the third halving (block 6,132,390).",
  "- From NU8 (block 3,685,000) the former 8% ZCG stream accrues to the Future Dev and Legal Defense Fund Lockbox ([ZIP 1018](https://zips.z.cash/zip-1018)). No disbursement mechanism is defined for this lockbox yet.",
  "- The ZIP text on zips.z.cash is the authority on current rules.",
  "",
].join("\n");

const TABLE = [
  "### Quick Reference Table - Funding Evolution",
  "",
  "| Period | Miners | ECC/Bootstrap | ZF | ZCG / Lockbox | Coinholder fund | Notes |",
  "|--|--|--|--|--|--|--|",
  "| 2020 – Nov 2024 | 80% | 7% | 5% | 8% (Major Grants) | - | Original development fund (ZIP 1014) |",
  "| Nov 2024 – Nov 2025 | 80% | 0% | 0% | 8% (ZCG) | 12% (deferred lockbox) | NU6, ZIP 1015 |",
  "| Nov 2025 – 17 Dec 2026 | 80% | 0% | 0% | 8% (ZCG) | 12% (Coinholder-Controlled Fund) | NU6.1, ZIP 1016. End height moved to 6,132,390 by NU7. |",
  "| 17 Dec 2026 – third halving | 80% | 0% | 0% | 8% (Future Dev and Legal Defense Fund Lockbox) | 12% (Coinholder-Controlled Fund) | NU8, ZIP 1018. ZCG stream ends; 8% enters new lockbox. |",
  "",
].join("\n");

const CORE_ORGS = [
  "## 2. The Core Organizations & Their Funding Sources",
  "",
  "**Electric Coin Company (ECC) / Bootstrap Project**",
  "![ECC](https://zechub.wiki/content-images/image-2024-02-03-164918723-f59419848a.webp)",
  "- Original creators of Zcash (2016).",
  "- Historically received ~7% of the dev fund until November 2024.",
  "- In January 2026 the core team resigned and formed ZODL. ECC/Bootstrap no longer receives protocol funding or employs the primary development team.",
  "-> [Electric Coin Company](https://zechub.wiki/zcash-organizations/electric-coin-company)",
  "",
  "**Zcash Open Development Lab (ZODL)**",
  "![ZODL](https://zechub.wiki/content-images/198608b2-9059-4cb7-aeb8-9354971376fd-d67c2d46f5.webp)",
  "- Formed January 2026 by the former ECC engineering and product team.",
  "- Raised over $25 million from investors including a16z Crypto and Coinbase Ventures.",
  "- Continues core protocol development and maintains the Zodl wallet (formerly Zashi). No direct on-chain protocol funding.",
  "-> [ZODL](https://zechub.wiki/zcash-organizations/zodl) · [zodl.com](https://zodl.com/)",
  "",
  "**Zcash Foundation (ZF)**",
  "![ZF](https://zechub.wiki/content-images/image-2024-02-03-165803028-2532c6c3ac.webp)",
  "- Independent 501(c)(3) nonprofit. Maintains Zebra and runs ZCAP.",
  "- Historically received 5% of the dev fund. No longer receives direct protocol funding post-NU6.",
  "- Acts as a Key-Holder Organization under ZIP 1016.",
  "-> [Zcash Foundation](https://zechub.wiki/zcash-organizations/zcash-foundation) · [zfnd.org](https://zfnd.org/)",
  "",
  "**Zcash Community Grants (ZCG)**",
  "- Community-elected committee that funds independent teams and projects.",
  "- Received the 8% block subsidy stream until NU8 (17 December 2026). After NU8 that stream ends; the same 8% accrues to the Future Dev and Legal Defense Fund Lockbox under ZIP 1018.",
  "-> [Zcash Community Grants](https://zechub.wiki/zcash-organizations/zcash-community-grants)",
  "",
  "**Financial Privacy Foundation (FPF)**",
  "- Cayman Islands non-profit that administered the ZCG 8% stream.",
  "- After NU8 it no longer receives that protocol allocation.",
  "-> [Financial Privacy Foundation](https://zechub.wiki/zcash-organizations/financial-privacy-foundation)",
  "",
  "**Shielded Labs**",
  "- Independent, donation-funded organization in Switzerland. Never received Development Fund or block-reward funding.",
  "- Acts as a Key-Holder Organization under ZIP 1016.",
  "-> [Shielded Labs](https://zechub.wiki/zcash-organizations/shielded-labs) · [shieldedlabs.net](https://shieldedlabs.net/)",
  "",
  "**Valar Group**",
  "![Valar Group](https://zechub.wiki/content-images/0dc8c697-bcad-492a-b024-89b502d27af4-4c0d4552c2.webp)",
  "- Independent engineering group led by Dev Ojha.",
  "- Focus: private coinholder governance (Shielded Vote), full-node software (Zakura, co-led with Project Tachyon), PIR, and protocol scaling.",
  "- Major contributor to Ironwood architecture and formal verification. No direct Development Fund funding.",
  "-> [Valar Group](https://zechub.wiki/zcash-organizations/valar-group)",
  "",
  "**Project Tachyon**",
  "![Project Tachyon](https://z.cash/wp-content/uploads/2026/08/project-tachyon.webp)",
  "- Scaling and cryptography effort led by Sean Bowe.",
  "- Proposes oblivious synchronization and a redesigned shielded protocol for high throughput and a path to post-quantum privacy. Co-leads Zakura with Valar Group.",
  "- Not a shipped feature; not part of NU7. No direct Development Fund funding.",
  "-> [Project Tachyon](https://zechub.wiki/zcash-tech/project-tachyon) · [tachyon.z.cash](https://tachyon.z.cash/)",
  "",
].join("\n");

function swap(text: string, from: string, to: string, end: string): string | null {
  const i = text.indexOf(from);
  const j = text.indexOf(end, i + 1);
  if (i < 0 || j < 0) return null;
  return text.slice(0, i) + to + text.slice(j);
}

export function rewriteGovernanceGuide(original: string): string {
  if (!original.includes("# Zcash Funding & Governance Overview")) return original;

  // Anchors match the updated source (NU8 version)
  let text = swap(
    original,
    "### Current model (since NU8, 17 December 2026, block 3,685,000)",
    MODEL,
    "## 2. The Core Organizations & Their Funding Sources",
  );
  if (!text) return original;

  const t2 = swap(
    text,
    "### The Coinholder-Controlled Fund and the new lockbox",
    FUTURE,
    "### Quick Reference Table - Funding Evolution",
  );
  if (!t2) return original;

  const t3 = swap(
    t2,
    "### Quick Reference Table - Funding Evolution",
    TABLE,
    "## 5. Related Resources",
  );
  if (!t3) return original;

  const t4 = swap(
    t3,
    "## 2. The Core Organizations & Their Funding Sources",
    CORE_ORGS,
    "## 3. Governance - How Decisions Are Made",
  );
  if (!t4) return original;

  text = t4
    .replace(/ZIP Editors \(currently[^)]*\)/, "ZIP Editors (the current list is published on [zips.z.cash](https://zips.z.cash))")
    .split("under proposed ZIP 1016").join("under ZIP 1016")
    .replace("ZIP 1016 (proposed coinholder model)", "ZIP 1016 (Coinholder-Controlled Fund)");

  return text;
}
