import { CONSENSUS_BRANCH_IDS, HexReader, parseZcashTransaction, type ParsedTransaction } from "./zcash-tx-parser";

/**
 * Reads the Orchard and Ironwood memos of a raw transaction, in the browser.
 *
 * @cipherscan/zcash-decoder 1.0.7 predates NU8: it refuses NU8's consensus branch ID
 * and the v7 format (ZIP 248), so on its own it can't read any current transaction.
 * The notes themselves did not change, so `toDecoderTransaction` hands them over in the
 * v6 layout it knows. Once a decoder release reads NU8 and v7, that function can go.
 */

export interface DecryptedMemo {
  memo: string;
  zatoshis: number;
  pool: "orchard" | "ironwood";
}

export type MemoDecryptErrorCode = "invalidKey" | "saplingUnsupported" | "unsupportedVersion" | "decryptFailed";

export class MemoDecryptError extends Error {
  constructor(readonly code: MemoDecryptErrorCode) {
    super(code);
    this.name = "MemoDecryptError";
  }
}

const NU7_BRANCH_ID = "d90a1977"; // 0x77190AD9 (ZIP 259), little-endian
const V6_NU7_HEADER = `0600008098b684d8${NU7_BRANCH_ID}${"00".repeat(8)}`;
const ACTION_BYTES = 820;
const UNKNOWN = "Unknown"; // the parser's name for a branch ID it doesn't list
/** The start of a v5 or later transaction: version, version group ID, consensus branch ID. */
const HEADER = /^([0-9a-f]{2})000080[0-9a-f]{8}([0-9a-f]{8})/;

const compactSize = (n: number): string => {
  const le = (bytes: number) =>
    Array.from({ length: bytes }, (_, i) =>
      (Math.floor(n / 256 ** i) % 256).toString(16).padStart(2, "0"),
    ).join("");
  if (n < 253) return le(1);
  return n < 0x10000 ? `fd${le(2)}` : `fe${le(4)}`;
};

/**
 * True when the header names a version or a branch ID the parser doesn't list. It reads
 * the header alone, because the next upgrade can also change the layout after it.
 */
function isFromNewerUpgrade(hex: string): boolean {
  const [, version, branch] = HEADER.exec(hex) ?? [];
  if (!version || parseInt(version, 16) < 5) return false;
  const branchId = parseInt(branch.match(/../g)!.reverse().join(""), 16);
  return parseInt(version, 16) > 7 || !(branchId in CONSENSUS_BRANCH_IDS);
}

/** A v6 bundle holding the given v7 actions, with zeros for the proof and signatures. */
function v6Bundle(effects: string | undefined): string {
  if (effects === undefined) return "00";
  const reader = new HexReader(effects);
  const count = reader.readCompactSize();
  if (count === 0) return "00";
  const actions = reader.readBytes(count * ACTION_BYTES);
  const flags = reader.readBytes(1);
  const proofBytes = 2720 + 2272 * count; // ZIP 225, sizeProofsOrchard
  return [
    compactSize(count),
    actions,
    flags,
    "00".repeat(8 + 32), // value balance, anchor
    compactSize(proofBytes),
    "00".repeat(proofBytes + 64 * count + 64),
  ].join("");
}

/** The payloads of a v7 transaction's effecting bundle map, keyed by bundle type. */
function v7Effects(hex: string): Map<number, string> {
  const reader = new HexReader(hex);
  reader.skip(16); // version, version group ID, branch ID, expiry height
  for (let n = reader.readCompactSize(); n > 0; n--) {
    reader.readCompactSize(); // type
    reader.readCompactSize(); // variant
    reader.skip(8); // value pool delta
  }
  const effects = new Map<number, string>();
  for (let n = reader.readCompactSize(); n > 0; n--) {
    const type = reader.readCompactSize();
    reader.readCompactSize(); // variant
    effects.set(type, reader.readBytes(reader.readCompactSize()));
  }
  return effects;
}

/**
 * Only for reading notes. The result is not a valid transaction and must never be shown
 * or broadcast. It can't produce a false memo: decryption checks each note against its
 * own commitment, and neither the branch ID nor the proof takes part in that.
 */
function toDecoderTransaction(hex: string, { version, consensusBranchName }: ParsedTransaction): string {
  if (version === 7) {
    const effects = v7Effects(hex);
    return `${V6_NU7_HEADER}00000000${v6Bundle(effects.get(3))}${v6Bundle(effects.get(4))}`;
  }
  if (consensusBranchName === "NU8" || consensusBranchName === UNKNOWN) {
    return hex.slice(0, 16) + NU7_BRANCH_ID + hex.slice(24);
  }
  return hex;
}

async function loadDecoder() {
  const { ZcashWASM } = await import("@cipherscan/zcash-decoder");
  await ZcashWASM.init();
  // The package's own wrapper returns the first memo only; the session returns all of them.
  const { ScanSession } = await import("@cipherscan/zcash-decoder/wasm/zcash_wasm.js");
  return ScanSession;
}

let decoderPromise: ReturnType<typeof loadDecoder> | undefined;

function getDecoder() {
  decoderPromise ??= loadDecoder().catch((error: unknown) => {
    decoderPromise = undefined;
    throw error;
  });
  return decoderPromise;
}

export async function decryptMemos(rawHex: string, viewingKey: string): Promise<DecryptedMemo[]> {
  const ScanSession = await getDecoder();
  let session: InstanceType<typeof ScanSession>;
  try {
    session = new ScanSession(viewingKey);
  } catch {
    throw new MemoDecryptError("invalidKey"); // not a UFVK, or one without an Orchard key
  }

  const hex = rawHex.replace(/\s/g, "").toLowerCase();
  let reason: MemoDecryptErrorCode = isFromNewerUpgrade(hex) ? "unsupportedVersion" : "decryptFailed";
  try {
    const tx = parseZcashTransaction(hex);
    if (reason === "decryptFailed" && tx.nOutputsSapling > 0) reason = "saplingUnsupported";
    const outputs: { memo: string; amount_zatoshis: number; pool: DecryptedMemo["pool"] }[] =
      tx.orchardActions + tx.ironwoodActions > 0
        ? JSON.parse(session.decrypt_memos(toDecoderTransaction(hex, tx)))
        : [];
    if (outputs.length > 0) {
      return outputs.map(({ memo, amount_zatoshis, pool }) => ({ memo, zatoshis: amount_zatoshis, pool }));
    }
  } catch {
    // Malformed, or a format this code can't read: `reason` says which.
  } finally {
    session.free();
  }
  throw new MemoDecryptError(reason);
}
