import { MARGINAL_FEE_ZATOSHIS } from "./zip317";

/** ZIP 231 "Memo bundle": each chunk carries 256 bytes of plaintext (272 B on the wire). */
export const MEMO_CHUNK_BYTES = 256;
export const MEMO_CHUNK_LIMIT = 64;
/** ZIP 231 "Changes to ZIP 317": two free chunks when the tx has shielded outputs. */
export const FREE_MEMO_CHUNKS = 2;

/**
 * Chunks in the memo bundle for `memoBytes` of memo data in a transaction with
 * shielded outputs. ZIP 231 "Memo bundle padding": an even number of chunks,
 * minimum 2, at most MEMO_CHUNK_LIMIT.
 */
export function memoChunks(memoBytes: number): number {
  const needed = Math.ceil(Math.max(0, memoBytes) / MEMO_CHUNK_BYTES);
  const even = needed + (needed % 2);
  return Math.min(MEMO_CHUNK_LIMIT, Math.max(2, even));
}

/** Memo contribution to ZIP 317 logical_actions: max(0, nMemoChunks - 2). */
export function memoFee(
  chunks: number,
  marginalFee: number = MARGINAL_FEE_ZATOSHIS,
): number {
  return Math.max(0, chunks - FREE_MEMO_CHUNKS) * marginalFee;
}
