import { buildZip321Uri, formatZecAmount } from "./zip321";

/**
 * Address that receives shielded newsletter subscribe and unsubscribe
 * requests. Kept byte-for-byte as the newsletter QR code has used it, so
 * existing requests keep reaching the same wallet.
 */
export const NEWSLETTER_ADDRESS =
  "u1n6sscrlxhz8a9wlvfa076rux7q00lff48jt62kje09ds5ntynlp2hcrsf3emtprts3z59yt99cvzwvnz7lvzgrpdxqrj3kxfx98y2pt46qry87rqcfuj02x3xsj0jqqnehhzd8hy090tntqwsx8ncatsckzmnw43yqqntuv668av4vhqf2p6payrz94cstm2v465f4nllmpawp5jcat";

// Integer zatoshi stay exact as JS numbers: the 21M ZEC supply is
// 2.1e15 zatoshi, below Number.MAX_SAFE_INTEGER (~9.007e15).
const ZATOSHI_PER_ZEC = 100_000_000;

/** Amount used when the caller does not pass one: the 0.05 ZEC subscription fee. */
const DEFAULT_AMOUNT_ZATOSHI = 5_000_000;

/** Each optional feature (encryption, FEC) adds 0.05 ZEC. */
const OPTION_SURCHARGE_ZATOSHI = 5_000_000;

export interface NewsletterPaymentRequest {
  /** Base amount in ZEC. Defaults to the 0.05 ZEC subscription fee. */
  amount?: number;
  /** Optional leading token for the memo. Omitted from the memo when empty. */
  prefix?: string;
  memo?: string;
  encrypt?: boolean;
  fec?: boolean;
}

/**
 * Converts a canonical ZIP-321 decimal string to zatoshi with integer
 * arithmetic, so surcharges never pick up binary floating-point error
 * (0.05 + 0.05 + 0.05 is 0.15000000000000002 as a JS number).
 */
function zecStringToZatoshi(zec: string): number {
  const [whole, fraction = ""] = zec.split(".");
  return Number(whole) * ZATOSHI_PER_ZEC + Number(fraction.padEnd(8, "0"));
}

function zatoshiToZecString(zatoshi: number): string {
  const whole = Math.floor(zatoshi / ZATOSHI_PER_ZEC);
  const fraction = String(zatoshi % ZATOSHI_PER_ZEC).padStart(8, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : String(whole);
}

/**
 * Builds the memo the newsletter service reads: optional prefix, the
 * encryption and FEC flags, then the request text. An empty prefix is left
 * out, so the memo never starts with "undefined".
 */
export function buildNewsletterMemo({
  prefix,
  memo,
  encrypt,
  fec,
}: Pick<NewsletterPaymentRequest, "prefix" | "memo" | "encrypt" | "fec">): string {
  const header = [prefix?.trim(), encrypt ? "e1" : "e0", fec ? "f1" : "f0"]
    .filter(Boolean)
    .join(" ");
  return memo ? `${header} | ${memo}` : header;
}

/** Returns the requested amount, plus surcharges, as a canonical ZIP-321 decimal. */
export function newsletterAmount({
  amount,
  encrypt,
  fec,
}: Pick<NewsletterPaymentRequest, "amount" | "encrypt" | "fec">): string {
  let zatoshi =
    amount === undefined ? DEFAULT_AMOUNT_ZATOSHI : zecStringToZatoshi(formatZecAmount(amount));
  if (encrypt) zatoshi += OPTION_SURCHARGE_ZATOSHI;
  if (fec) zatoshi += OPTION_SURCHARGE_ZATOSHI;
  return zatoshiToZecString(zatoshi);
}

/**
 * Builds the ZIP-321 payment URI for a newsletter request.
 * Throws if the amount is invalid or the memo exceeds 512 bytes, so callers
 * can show an error instead of a QR code that wallets would reject.
 */
export function buildNewsletterPaymentUri(request: NewsletterPaymentRequest): string {
  return buildZip321Uri([
    {
      address: NEWSLETTER_ADDRESS,
      amount: newsletterAmount(request),
      memo: buildNewsletterMemo(request),
    },
  ]);
}
