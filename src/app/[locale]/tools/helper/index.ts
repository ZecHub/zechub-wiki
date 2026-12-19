export type ZcashNetwork = "mainnet" | "testnet" | "unknown";

export function detectZcashNetwork(addr: string): ZcashNetwork {
  if (!addr) return "unknown";

  // Testnet. "tm" is P2PKH and "t2" is P2SH.
  if (
    addr.startsWith("tm") ||
    addr.startsWith("t2") ||
    addr.startsWith("utest1") ||
    addr.startsWith("ztestsapling") ||
    addr.startsWith("textest1")
  ) {
    return "testnet";
  }

  // Mainnet. Transparent mainnet addresses are P2PKH ("t1") or P2SH ("t3");
  // omitting "t3" made valid multisig/script addresses fall through to
  // "unknown", which the payment tools render as "Testnet".
  if (
    addr.startsWith("t1") ||
    addr.startsWith("t3") ||
    addr.startsWith("zs1") ||
    addr.startsWith("u1") ||
    addr.startsWith("tex1")
  ) {
    return "mainnet";
  }

  return "unknown";
}

export function encodeMemo(memo: string) {
  try {
    const b64 = btoa(unescape(encodeURIComponent(memo)));
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch {
    return undefined;
  }
}

export async function fetchZecPrice(
  url: string,
  amount: string,
  currency: string,
) {
  return await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: parseFloat(amount),
      from: currency,
      to: "zec",
    }),
  });
}

export async function resolveQRCode(
  url: string,
  address: string,
  amount: string,
  label?: string,
) {
  return await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      address,
      amount,
      label,
    }),
  });
}