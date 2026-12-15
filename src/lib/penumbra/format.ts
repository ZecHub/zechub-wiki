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
  const base =
    Number(amount?.hi ?? BigInt(0)) * 2 ** 64 + Number(amount?.lo ?? BigInt(0));
  return String(base / 10 ** exponent);
}
