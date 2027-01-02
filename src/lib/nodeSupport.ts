// When a node release stops running. Zebra and Zakura refuse to run past a fixed
// mainnet block, so that nobody stays on old rules without noticing. The block is
// written into each release, in end_of_support.rs, and differs from release to
// release. This reads it from the release's own source, so nothing here has to be
// updated when a new one comes out.

import { MAINNET_ERAS } from "./walletBirthday";

type VersionNumbers = readonly [number, number, number];

export const NODE_SOFTWARE = {
  zebra: {
    name: "Zebra",
    command: "zebrad --version",
    repo: "ZcashFoundation/zebra",
    sourcePath: "zebrad/src/components/sync/end_of_support.rs",
    firstForNu7: [7, 0, 0] as VersionNumbers,
  },
  zakura: {
    name: "Zakura",
    command: "zakurad --version",
    repo: "zakura-core/zakura",
    sourcePath: "crates/zakurad/src/components/sync/end_of_support.rs",
    firstForNu7: [1, 7, 0] as VersionNumbers,
  },
} as const;

export type NodeSoftware = keyof typeof NODE_SOFTWARE;

export const isNodeSoftware = (value: unknown): value is NodeSoftware =>
  typeof value === "string" && Object.hasOwn(NODE_SOFTWARE, value);

/** NU7 on mainnet: its first block and that block's time. */
export const NU7 = MAINNET_ERAS[MAINNET_ERAS.length - 1];

const DAY = 86_400;
/** Mark a release as ending soon from this many days before its last block. */
export const SOON_DAYS = 7;

export type ParsedVersion = { version: string; numbers: VersionNumbers };

/**
 * Finds the release number in what a person types or pastes: "8.0.1", "v8.0.1" or
 * the output of `zebrad --version`. Null if there is none, or if it is a release
 * candidate: those are test builds, and some of them don't know the mainnet
 * height of the upgrade they were made for.
 */
export function parseVersion(text: string): ParsedVersion | null {
  const match = /(?:^|[\sv])(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?![\w.-])/.exec(text.trim());
  if (!match) return null;
  const numbers = [Number(match[1]), Number(match[2]), Number(match[3])] as const;
  return { version: numbers.join("."), numbers };
}

/** Below zero if release `a` comes before `b`, zero if they are the same. */
export function compareVersions(a: VersionNumbers, b: VersionNumbers): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/** Whether the release has the NU7 rules, without which it can't follow mainnet today. */
export const knowsNu7 = (software: NodeSoftware, { numbers }: ParsedVersion) =>
  compareVersions(numbers, NODE_SOFTWARE[software].firstForNu7) >= 0;

/**
 * The height `days` after `height` as both nodes count it: every block takes the
 * target spacing in force, and the first block of an era already arrives at that
 * era's spacing.
 */
export function heightAfterDays(height: number, days: number): number {
  let h = height;
  let left = days * DAY;
  for (let i = 0; i < MAINNET_ERAS.length; i++) {
    const { spacing } = MAINNET_ERAS[i];
    const next = MAINNET_ERAS[i + 1];
    if (next && h >= next.height - 1) continue;
    const room = next ? (next.height - 1 - h) * spacing : Infinity;
    if (left <= room) return h + Math.floor(left / spacing);
    h = next!.height - 1;
    left -= room;
  }
  return h;
}

/**
 * The last mainnet block a release runs at, from its end_of_support.rs. Releases
 * that know NU7 write it in one of two ways:
 * - Zebra 8.0.1: EOS_HEIGHT, the block itself.
 * - Earlier Zebra: ESTIMATED_RELEASE_HEIGHT plus EOS_PANIC_AFTER days of blocks.
 *   Zakura does the same, and caps the result at MAINNET_EOS_HEIGHT.
 * Null if the file has neither, or has one of these names in a form this can't
 * read: a missed cap would promise weeks that the node doesn't have.
 */
export function lastSupportedHeight(source: string): number | null {
  const constant = (name: string) => {
    const match = new RegExp(`^\\s*(?:pub(?:\\([a-z]+\\))? )?const ${name}: (?:u32 = |Height = Height\\()([\\d_]+)\\)?;`, "m").exec(source);
    return match ? Number(match[1].replaceAll("_", "")) : null;
  };
  const unread = (name: string) => new RegExp(`\\b${name}\\b`).test(source) && constant(name) === null;
  if (unread("EOS_HEIGHT") || unread("MAINNET_EOS_HEIGHT")) return null;

  const exact = constant("EOS_HEIGHT");
  if (exact !== null) return exact;
  const release = constant("ESTIMATED_RELEASE_HEIGHT");
  const days = constant("EOS_PANIC_AFTER");
  if (release === null || days === null) return null;
  return Math.min(heightAfterDays(release, days), constant("MAINNET_EOS_HEIGHT") ?? Infinity);
}

export type ChainTip = { height: number; time: number };

/**
 * What /api/node-support answers. `lastHeight` is null if the release predates
 * NU7, `newest` if GitHub didn't name a full release as the newest.
 */
export type NodeSupport = {
  software: NodeSoftware;
  version: string;
  newest: string | null;
  lastHeight: number | null;
  tip: ChainTip;
};

export type Countdown = {
  /** Blocks the release still follows. Negative once the chain has passed it. */
  blocksLeft: number;
  /** When the first block it refuses arrives, in Unix seconds, at the target spacing. */
  stopsAt: number;
  state: "running" | "soon" | "stopped";
};

export function countdown(lastHeight: number, tip: ChainTip): Countdown {
  const { spacing } = MAINNET_ERAS[MAINNET_ERAS.length - 1];
  const blocksLeft = lastHeight - tip.height;
  const secondsLeft = (blocksLeft + 1) * spacing;
  return {
    blocksLeft,
    stopsAt: tip.time + secondsLeft,
    state: blocksLeft < 0 ? "stopped" : secondsLeft < SOON_DAYS * DAY ? "soon" : "running",
  };
}
