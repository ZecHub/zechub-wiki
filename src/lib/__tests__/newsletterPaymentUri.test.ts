import { TextDecoder, TextEncoder } from "util";
import {
  NEWSLETTER_ADDRESS,
  buildNewsletterMemo,
  buildNewsletterPaymentUri,
  newsletterAmount,
} from "../newsletterPaymentUri";
import { parseZip321Uri } from "../zip321";

if (typeof globalThis.TextEncoder === "undefined") {
  globalThis.TextEncoder = TextEncoder as typeof globalThis.TextEncoder;
}
if (typeof globalThis.TextDecoder === "undefined") {
  globalThis.TextDecoder = TextDecoder as typeof globalThis.TextDecoder;
}
if (typeof globalThis.btoa === "undefined") {
  globalThis.btoa = (data: string) =>
    Buffer.from(data, "binary").toString("base64");
}
if (typeof globalThis.atob === "undefined") {
  globalThis.atob = (data: string) =>
    Buffer.from(data, "base64").toString("binary");
}

const SUBSCRIBER = "u1syntheticsubscriberaddressforteststhatisnotarealaddress";

function parsed(uri: string) {
  const items = parseZip321Uri(uri);
  expect(items).toHaveLength(1);
  return items[0];
}

describe("newsletter payment URI (#1246)", () => {
  it("requests exactly 0.0001 ZEC for an unsubscribe", () => {
    const uri = buildNewsletterPaymentUri({
      amount: 0.0001,
      memo: `UNSUBSCRIBE | Address: ${SUBSCRIBER}`,
    });

    expect(uri).toContain("amount=0.0001&");
    const item = parsed(uri);
    expect(item.address).toBe(NEWSLETTER_ADDRESS);
    expect(item.amount).toBe("0.0001");
    expect(item.memo).toBe(`e0 f0 | UNSUBSCRIBE | Address: ${SUBSCRIBER}`);
  });

  it("keeps the 0.05 ZEC subscription fee", () => {
    const item = parsed(
      buildNewsletterPaymentUri({
        amount: 0.05,
        memo: `Subscription: Ecosystem News | Address: ${SUBSCRIBER}`,
      }),
    );

    expect(item.amount).toBe("0.05");
    expect(item.memo).toBe(`e0 f0 | Subscription: Ecosystem News | Address: ${SUBSCRIBER}`);
  });

  it("defaults to 0.05 ZEC when no amount is passed", () => {
    expect(newsletterAmount({})).toBe("0.05");
  });

  it("never starts the memo with 'undefined' when no prefix is passed", () => {
    const memo = parsed(buildNewsletterPaymentUri({ memo: "UNSUBSCRIBE" })).memo;
    expect(memo).toBe("e0 f0 | UNSUBSCRIBE");
    expect(memo).not.toMatch(/undefined/);
  });

  it("puts a non-empty prefix first and ignores a blank one", () => {
    expect(buildNewsletterMemo({ prefix: "ZH", memo: "m" })).toBe("ZH e0 f0 | m");
    expect(buildNewsletterMemo({ prefix: "  ", memo: "m" })).toBe("e0 f0 | m");
  });

  it("adds the encryption and FEC surcharges in exact zatoshi", () => {
    // As JS numbers, 0.05 + 0.05 + 0.05 is 0.15000000000000002.
    expect(newsletterAmount({ encrypt: true, fec: true })).toBe("0.15");
    expect(newsletterAmount({ amount: 0.0001, encrypt: true })).toBe("0.0501");
    expect(buildNewsletterMemo({ memo: "m", encrypt: true, fec: true })).toBe("e1 f1 | m");
  });

  it("rejects amounts finer than one zatoshi instead of rounding them", () => {
    expect(() => buildNewsletterPaymentUri({ amount: 0.000000001, memo: "m" })).toThrow(
      /decimal places|zatoshi/,
    );
  });

  it("rejects a memo over 512 bytes instead of emitting an invalid request", () => {
    const memo = `UNSUBSCRIBE | Address: u1${"x".repeat(520)}`;
    expect(() => buildNewsletterPaymentUri({ amount: 0.0001, memo })).toThrow(/512-byte/);
  });
});
