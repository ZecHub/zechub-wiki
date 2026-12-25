/**
 * Helpers and constants used by the ZIP tracker UI.
 *
 * The ZIP list itself is no longer hardcoded here — it's fetched live
 * from github.com/zcash/zips at request time (see lib/load-zips.ts).
 */

import type { ZipStatus } from "./types";
import { primaryUpgrade, upgradeLabel } from "./networkUpgrades";

export const STATUS_ORDER: ZipStatus[] = [
  "Reserved",
  "Draft",
  "Proposed",
  "Active",
  "Final",
  "Withdrawn",
  "Obsolete",
];

export const LIFECYCLE: ZipStatus[] = ["Reserved", "Draft", "Proposed", "Final"];

export function fmtZipNum(n: number): string {
  if (n < 1000) return String(n).padStart(4, "0");
  return String(n);
}

/** The line above a sandbox title: number, latest upgrade the ZIP is part of (if any), status. */
export function sandboxCaption(num: number, status: ZipStatus): string {
  const upgrade = primaryUpgrade(num);
  return [`ZIP ${fmtZipNum(num)}`, upgrade && upgradeLabel(upgrade), status]
    .filter(Boolean)
    .join(" · ");
}

export function zipUrl(n: number): string {
  return `https://zips.z.cash/zip-${String(n).padStart(4, "0")}`;
}

// ZIPs whose source in zcash/zips is still reStructuredText (zips/ listing,
// 2026-12-11). Every other ZIP, including all new ones, is Markdown.
const RST_ZIPS = new Set([
  0, 1, 2, 32, 68, 76, 112, 113, 143, 155, 173, 200, 201, 202, 203, 204, 205,
  206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 220, 221, 222,
  224, 225, 226, 227, 228, 230, 236, 239, 243, 244, 245, 246, 248, 250, 251,
  252, 300, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, 311, 312, 313,
  314, 315, 316, 317, 319, 320, 321, 322, 323, 324, 332, 339, 400, 401, 402,
  403, 416, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011,
  1012, 1013, 1014, 1015, 2001, 2002, 2003, 2004,
]);

export function zipGithubUrl(n: number): string {
  const ext = RST_ZIPS.has(n) ? "rst" : "md";
  return `https://github.com/zcash/zips/blob/main/zips/zip-${String(n).padStart(4, "0")}.${ext}`;
}
