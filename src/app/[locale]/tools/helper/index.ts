import { addressNotices } from "@/lib/zip316/unifiedAddress";
import type { ZaddrModuleAny } from "../hooks/useWasm";

export type ZcashNetwork = "mainnet" | "testnet" | "unknown";

export interface ZcashAddressValidation {
  valid: boolean;
  error?: string;
  addressType?: string;
}

export function validateZcashAddress(
  address: string,
  module: ZaddrModuleAny,
): ZcashAddressValidation {
  const validate =
    module.isZcashAddressValid ?? module.is_valid_zcash_address;
  if (!validate) {
    return { valid: false, error: "WASM validation functions missing" };
  }

  try {
    const blocked = addressNotices(address).find((notice) => notice.blocked);
    if (blocked) return { valid: false, error: blocked.message };

    if (!validate(address)) {
      return { valid: false, error: "Not a valid Zcash address" };
    }

    const getType = module.getZcashAddressType ?? module.get_zcash_address_type;
    return { valid: true, addressType: getType?.(address) };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : "Validation failed",
    };
  }
}

export function detectZcashNetwork(addr: string): ZcashNetwork {
  if (!addr) return "unknown";

  // Testnet. "tm" is P2PKH and "t2" is P2SH.
  if (
    addr.startsWith("tm") ||
    addr.startsWith("t2") ||
    addr.startsWith("utest1") ||
    addr.startsWith("zutest1") ||
    addr.startsWith("tutest1") ||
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
    addr.startsWith("zu1") ||
    addr.startsWith("tu1") ||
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