export const MAX_URI_LENGTH = 4096;

// ZIP-321 addresses use alphanumeric encodings (Base58 / Bech32 / Bech32m).
// Allowing "-" and "_" keeps synthetic test fixtures working while rejecting
// authority/path separators and URL delimiters ("/", "\\", ":", "@", "[", "]").
const ADDRESS_PART_RE = /^[A-Za-z0-9_-]+$/;

// Query-only / multi-recipient ZIP-321 URIs (`zcash:?address=...`) must carry
// at least one non-empty address or indexed address parameter (`address.1`..`address.9999`).
const QUERY_ADDRESS_PARAM_RE =
  /(?:^|&)address(?:\.[1-9]\d{0,3})?=[A-Za-z0-9_-]+(?:&|$)/;

function hasControlOrWhitespace(value: string): boolean {
  if (/\s/.test(value)) return true;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

/**
 * Validates that a candidate string is a well-formed `zcash:` payment request
 * URI safe to persist and pass to `NextResponse.redirect`.
 *
 * Accepts single-recipient (`zcash:<address>[?<params>]`) and multi-recipient /
 * query-only (`zcash:?address=<address>&...`) ZIP-321 forms while rejecting
 * other schemes, authority-bearing URIs (`zcash://...`), fragments, control or
 * whitespace characters, oversized payloads, and strings rejected by `new URL`.
 */
export function isValidZcashPaymentUri(uri: string): boolean {
  if (
    typeof uri !== "string" ||
    uri.length === 0 ||
    uri.length > MAX_URI_LENGTH
  ) {
    return false;
  }

  if (hasControlOrWhitespace(uri)) {
    return false;
  }

  if (uri.slice(0, 6).toLowerCase() !== "zcash:") {
    return false;
  }

  const rest = uri.slice(6);
  if (rest.length === 0 || rest.includes("#")) {
    return false;
  }

  const queryIdx = rest.indexOf("?");
  const addressPart = queryIdx === -1 ? rest : rest.slice(0, queryIdx);
  const queryPart = queryIdx === -1 ? "" : rest.slice(queryIdx + 1);

  if (queryIdx !== -1 && queryPart.length === 0) {
    return false;
  }

  if (addressPart.length > 0) {
    if (!ADDRESS_PART_RE.test(addressPart)) {
      return false;
    }
  } else if (!QUERY_ADDRESS_PARAM_RE.test(queryPart)) {
    return false;
  }

  try {
    return new URL(uri).protocol === "zcash:";
  } catch {
    return false;
  }
}
