/*
 * What is known about the proposal to pause Sapling. When something is decided,
 * change it here: the page, the notices above the articles and the calendar entry
 * follow in all languages.
 */
export type Stage = "proposed" | "decided" | "paused" | "reopened" | "dropped";
/** What the page shows. */
export type Shown = Stage | "outdated";

export interface SaplingPause {
  stage: Stage;
  /** Days in UTC. */
  checked: string;
  votesEnd: string;
  pause: string;
}

export const SAPLING_PAUSE: SaplingPause = {
  stage: "proposed",
  checked: "2026-12-28",
  votesEnd: "2027-01-05",
  pause: "2027-01-12",
};

/** NU8: old wallets stopped sending, and nothing new can go into Sapling. */
export const NU8_DAY = "2026-12-17";

export const SAPLING_LINKS = {
  proposal: "https://forum.zcashcommunity.com/t/60414",
  votes: "https://governance.shieldedlabs.net/?poll=sapling-pause",
  foundation: "https://forum.zcashcommunity.com/t/60479",
  forum: "https://forum.zcashcommunity.com/t/46044",
  wallets: "https://cryppit.github.io/zcash-readiness/sapling/",
} as const;

/** Under their own titles, which are English in every language. */
export const SOURCES = [
  { title: "Proposal to Disable Sapling withdrawals on Jan 12th, until Quantum Recovery Goes Live", href: SAPLING_LINKS.proposal },
  { title: "The Sapling pause poll: where we are, what is at stake, and what each choice stands for", href: "https://forum.zcashcommunity.com/t/60477" },
  { title: "Wallet compatibility with the recovery statements (draft)", href: "https://github.com/zcash/pqzcash/blob/main/ragu-pcs/wallet-compatibility.md" },
  { title: "FROST on Zcash: Stop New Deployments and Move Funds Out of FROST Multisigs", href: SAPLING_LINKS.foundation },
];

const dayOf = (time: Date) => time.toISOString().slice(0, 10);

/** After its last known date a page that nobody updated says so, instead of claiming something old. */
export function stageOn(now: Date, { stage, votesEnd, pause }: SaplingPause = SAPLING_PAUSE): Shown {
  if (stage === "proposed" && dayOf(now) > votesEnd) return "outdated";
  if (stage === "decided" && dayOf(now) >= pause) return "outdated";
  return stage;
}

const DAY = 86_400_000;

/** Whole days until a day, negative once it's over. */
export const daysUntil = (day: string, now: Date) => (Date.parse(day) - Date.parse(dayOf(now))) / DAY;

/** There's still time, also when nobody has entered yet how the votes ended. */
export const isAhead = (now: Date, { stage, pause }: SaplingPause = SAPLING_PAUSE) =>
  (stage === "proposed" || stage === "decided") && daysUntil(pause, now) > 0;

/** The last Saturday before the pause, for people who have to look for an old backup first. */
export function reminderDay({ pause }: SaplingPause = SAPLING_PAUSE): string {
  const back = (new Date(pause).getUTCDay() + 1) % 7 || 7;
  return dayOf(new Date(Date.parse(pause) - back * DAY));
}

const SAPLING_ARTICLES = [
  "zcash-tech/sapling",
  "zcash-tech/nu8",
  "zcash-tech/road-to-quantum-safe-zec",
  "zcash-tech/is-zcash-post-quantum",
  "zcash-tech/post-quantum-security",
  "using-zcash/moving-out-of-sapling",
  "using-zcash/recovering-funds",
  "using-zcash/shielded-pools",
  "using-zcash/wallet-birthday-height",
  "start-here/shielded-zcash-explained-simply",
  "guides/migration-guide-zcashd-to-zebrad-zallet",
];

const FROST_ARTICLES = [
  "zcash-tech/frost",
  "zcash-tech/frost-threshold-custody",
  "zcash-tech/frost-escrow",
  "guides/ywallet-frost-demo",
  "guides/zkool-multisig",
];

export type NoticeKind = "proposed" | "decided" | "paused" | "frost";

/** The notice above an article, if it needs one. */
export function noticeFor(path: string, now: Date, pause: SaplingPause = SAPLING_PAUSE): NoticeKind | null {
  if (FROST_ARTICLES.includes(path)) return "frost";
  if (!SAPLING_ARTICLES.includes(path)) return null;
  if (pause.stage === "proposed" || pause.stage === "decided") return isAhead(now, pause) ? pause.stage : null;
  return pause.stage === "paused" ? "paused" : null;
}
