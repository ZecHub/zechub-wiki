import type { ClosedPool } from "@/lib/zip321";

/** Why a DAO member can't be messaged with a 0.01 ZEC memo payment. */
export function unavailableText(closedPool: ClosedPool | null): string {
  if (closedPool === "sapling") {
    return "Messaging unavailable: this member lists a Sapling-only address, which most wallets can't pay since NU8.";
  }
  if (closedPool === "sprout") {
    return "Messaging unavailable: this member lists a Sprout address, which wallets can't pay since Canopy.";
  }
  return "Messaging unavailable: no shielded address listed.";
}
