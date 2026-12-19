export function truncateString(str: string, maxLength = 20) {
  if (str.length > maxLength) {
    return str.substring(0, maxLength) + "...";
  }
  return str;
}

/**
 * Display amount of a Penumbra balance. `Amount` is a u128 split into `lo` and
 * `hi` u64 halves, and each asset has its own display exponent (UM and most
 * IBC tokens use 6, but e.g. DAI uses 18 and BCH 8).
 */
export function formatBalanceAmount(
  amount: { lo?: bigint; hi?: bigint } | undefined,
  exponent = 6
) {
  // BigInt throughout: Number loses precision above 2^53 (1 DAI + 1 base unit
  // rendered as "1"). No bigint literals or `**`: the build targets es6.
  const base =
    (amount?.hi ?? BigInt(0)) * BigInt("18446744073709551616") +
    (amount?.lo ?? BigInt(0));
  const div = BigInt("1" + "0".repeat(exponent));
  const whole = base / div;
  const frac = base % div;
  if (frac === BigInt(0)) return whole.toString();
  const fracStr = frac.toString().padStart(exponent, "0").replace(/0+$/, "");
  return `${whole}.${fracStr}`;
}
