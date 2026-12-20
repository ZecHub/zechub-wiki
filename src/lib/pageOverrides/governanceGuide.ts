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

function swap(text: string, from: string, to: string, end: string): string | null {
  const i = text.indexOf(from);
  const j = text.indexOf(end, i + 1);
  if (i < 0 || j < 0) return null;
  return text.slice(0, i) + to + text.slice(j);
}

export function rewriteGovernanceGuide(original: string): string {
  if (!original.includes("# Zcash Funding & Governance Overview")) return original;

  // Anchors match current source headings in Zcash_Governance.md
  let text = swap(
    original,
    "- **Current model (NU6.1 / November 24, 2025 onward)**",
    MODEL,
    "## 2. The Core Organizations & Their Funding Sources",
  );
  if (!text) return original;

  const t2 = swap(
    text,
    "5. **The Lockbox & ZIP 1016**",
    FUTURE,
    "## 4. Quick Reference Table - Funding Evolution",
  );
  if (!t2) return original;

  const t3 = swap(
    t2,
    "## 4. Quick Reference Table - Funding Evolution",
    TABLE,
    "## 5. Related Resources",
  );
  if (!t3) return original;

  text = t3
    .replace(/ZIP Editors \(currently[^)]*\)/, "ZIP Editors (the current list is published on [zips.z.cash](https://zips.z.cash))")
    .split("under proposed ZIP 1016").join("under ZIP 1016")
    .replace("ZIP 1016 (proposed coinholder model)", "ZIP 1016 (Coinholder-Controlled Fund)");

  return text;
}
