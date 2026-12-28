// Pure helpers for the Get Paid tool. They are kept free of React so they can
// be unit tested on their own.

export const AMOUNT_PRESETS = ["0.05", "0.1", "0.25", "0.5"] as const;
export const MIN_AMOUNT_ZEC = "0.0002";
export const NOTE_MAX_LENGTH = 120;
export const MAX_RECENT_HANDLES = 5;
// X shortens real links but not a zcash: URI, and counts some characters as
// two, so this is an approximation. X enforces the real limit in its composer.
export const X_POST_LIMIT = 280;

const ZATS_PER_ZEC = BigInt(100000000);
const AMOUNT_RE = /^(\d*)(?:\.(\d{1,8}))?$/;
const X_HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;

/** "0.5" becomes 50000000. Returns null unless the input is a plain decimal with at most 8 decimals. */
export function zecToZats(amount: string): bigint | null {
  const match = AMOUNT_RE.exec(amount.trim());
  if (!match) return null;
  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if (whole === "" && fraction === "") return null;
  return BigInt(whole === "" ? "0" : whole) * ZATS_PER_ZEC + BigInt(fraction.padEnd(8, "0"));
}

export function zatsToZec(zats: bigint): string {
  const whole = zats / ZATS_PER_ZEC;
  const fraction = (zats % ZATS_PER_ZEC).toString().padStart(8, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

/** Canonical amount for a zcash: URI ("0.50" becomes "0.5", ".5" becomes "0.5"), or null if invalid. */
export function normalizeAmount(amount: string): string | null {
  const zats = zecToZats(amount);
  return zats === null ? null : zatsToZec(zats);
}

export function meetsMinimum(amount: string, minimum: string = MIN_AMOUNT_ZEC): boolean {
  const value = zecToZats(amount);
  const floor = zecToZats(minimum);
  return value !== null && floor !== null && value >= floor;
}

/** "@zooko" or " zooko " become "zooko". Returns null for anything that is not a valid X handle. */
export function normalizeXHandle(input: string): string | null {
  const handle = input.trim().replace(/^@/, "");
  return X_HANDLE_RE.test(handle) ? handle : null;
}

/** Puts the handle first, drops an earlier copy (case-insensitive) and keeps the newest few. */
export function addRecentHandle(
  list: readonly string[],
  handle: string,
  max: number = MAX_RECENT_HANDLES,
): string[] {
  const key = handle.toLowerCase();
  return [handle, ...list.filter((item) => item.toLowerCase() !== key)].slice(0, max);
}

/** Reads the saved list defensively: bad JSON, wrong shape and invalid handles are dropped. */
export function parseStoredHandles(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const handles: string[] = [];
    for (const item of value) {
      if (typeof item !== "string") continue;
      const handle = normalizeXHandle(item);
      if (handle && !handles.some((existing) => existing.toLowerCase() === handle.toLowerCase())) {
        handles.push(handle);
      }
    }
    return handles.slice(0, MAX_RECENT_HANDLES);
  } catch {
    return [];
  }
}

export function buildShareText(args: {
  handle: string | null;
  amount: string;
  note: string;
  uri: string;
}): string {
  const mention = args.handle ? `@${args.handle} ` : "";
  const note = args.note.trim();
  const reason = note ? ` for ${note}` : "";
  return `${mention}Payment request: ${args.amount} ZEC${reason}. Pay with any Zcash wallet:\n${args.uri}`;
}

/** Version for a post that cannot carry the link: it says the link follows in a reply. */
export function buildShortShareText(args: { handle: string | null; amount: string; note: string }): string {
  const mention = args.handle ? `@${args.handle} ` : "";
  const note = args.note.trim();
  const reason = note ? ` for ${note}` : "";
  return `${mention}Payment request: ${args.amount} ZEC${reason}. The Zcash payment link is in the reply.`;
}

export function postLength(text: string): number {
  return Array.from(text).length;
}

export function canPostOnX(text: string): boolean {
  return postLength(text) <= X_POST_LIMIT;
}

export function buildXIntentUrl(text: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}

/** Size of a text in UTF-8 bytes, which is what a ZIP-321 memo is limited by. */
export function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}
