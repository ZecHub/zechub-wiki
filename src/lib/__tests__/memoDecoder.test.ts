/** @jest-environment node */
import notes from "./fixtures/memo-decoder-notes.json";
import { decryptMemos } from "../memoDecoder";

// Every transaction below pays the same public test key twice: 123 zatoshis in
// Orchard and 124 in Ironwood, both with the memo "hello". Proofs, signatures and
// anchors are zeroed: they play no part in reading a note.
const { viewingKey, orchardAction, ironwoodAction, flags } = notes;
const NU7 = "d90a1977";
const NU8 = "9230e142"; // 0x42E13092, ZIP 280
const FUTURE = "efbeadde"; // no such upgrade
const PROOF_BYTES = 4992; // one action

const bundle = (action: string) =>
  `01${action}${flags}${"00".repeat(40)}fd8013${"00".repeat(PROOF_BYTES + 128)}`;
const v5 = (branch: string) =>
  `050000800a27a726${branch}${"00".repeat(8)}00000000${bundle(orchardAction)}`;
const v6 = (branch: string) =>
  `0600008098b684d8${branch}${"00".repeat(8)}00000000${bundle(orchardAction)}${bundle(ironwoodAction)}`;

const compactSize = (n: number) =>
  n < 253
    ? n.toString(16).padStart(2, "0")
    : `fd${(n & 255).toString(16).padStart(2, "0")}${(n >> 8).toString(16).padStart(2, "0")}`;
const entry = (type: number, data: string, variant = 0) =>
  `${compactSize(type)}${compactSize(variant)}${compactSize(data.length / 2)}${data}`;
/** ZIP 248: header, then the value pool delta, effecting and authorizing maps. */
const v7 = (effects: string[], auths: string[], branch = NU8) =>
  `0700008020a38787${branch}00000000` +
  `00${compactSize(effects.length)}${effects.join("")}${compactSize(auths.length)}${auths.join("")}`;

/** Anchor, proof, then a spend and a binding signature, each after its sighash info. */
const AUTH = `${"00".repeat(32)}fd8013${"00".repeat(PROOF_BYTES)}${`0100${"00".repeat(64)}`.repeat(2)}`;

const ORCHARD = { memo: "hello", zatoshis: 123, pool: "orchard" };
const IRONWOOD = { memo: "hello", zatoshis: 124, pool: "ironwood" };

describe("decryptMemos", () => {
  it.each([
    ["v5 from NU7", v5(NU7), [ORCHARD]],
    ["v5 from NU8", v5(NU8), [ORCHARD]],
    ["v6 from NU7", v6(NU7), [ORCHARD, IRONWOOD]],
    ["v6 from NU8", v6(NU8), [ORCHARD, IRONWOOD]],
  ])("reads every memo of a %s transaction", async (_name, hex, expected) => {
    await expect(decryptMemos(hex, viewingKey)).resolves.toEqual(expected);
  });

  it("reads the Orchard and Ironwood memos of a v7 transaction", async () => {
    const hex = v7(
      [entry(3, `01${orchardAction}${flags}`), entry(4, `01${ironwoodAction}${flags}`)],
      [entry(3, AUTH), entry(4, AUTH)],
    );
    await expect(decryptMemos(hex, viewingKey)).resolves.toEqual([ORCHARD, IRONWOOD]);
  });

  it("keeps the pool right when a v7 transaction only has Ironwood", async () => {
    const hex = v7([entry(4, `01${ironwoodAction}${flags}`)], [entry(4, AUTH)]);
    await expect(decryptMemos(hex, viewingKey)).resolves.toEqual([IRONWOOD]);
  });

  it("does not invent a memo from an altered note", async () => {
    const last = orchardAction.length - 2 * 80 - 2; // last byte of encCiphertext
    const altered =
      orchardAction.slice(0, last) +
      (orchardAction.slice(last, last + 2) === "00" ? "01" : "00") +
      orchardAction.slice(last + 2);
    const hex = v7([entry(3, `01${altered}${flags}`)], [entry(3, AUTH)]);
    await expect(decryptMemos(hex, viewingKey)).rejects.toMatchObject({ code: "decryptFailed" });
  });

  it("says so when the transaction only has Sapling outputs", async () => {
    const hex = v7([entry(2, `0001${"00".repeat(756)}`)], []);
    await expect(decryptMemos(hex, viewingKey)).rejects.toMatchObject({ code: "saplingUnsupported" });
  });

  it("still reads a v6 memo under a branch ID it doesn't know yet", async () => {
    await expect(decryptMemos(v6(FUTURE), viewingKey)).resolves.toEqual([ORCHARD, IRONWOOD]);
  });

  it.each([
    ["an unknown branch ID and no readable memo", v5(FUTURE).replace(orchardAction, "00".repeat(820))],
    ["a version newer than v7", `08000080${"00".repeat(40)}`],
    ["a v7 Orchard variant with another layout", v7([entry(3, `01${orchardAction}aabbccdd${flags}`, 1)], [], FUTURE)],
    ["a v7 bundle type this tool doesn't know", v7([entry(9, "0011223344")], [], FUTURE)],
    ["a v6 layout the parser can't follow", `${v6(FUTURE)}aabb`],
  ])("says the transaction is too new, not that the key is wrong: %s", async (_name, hex) => {
    await expect(decryptMemos(hex, viewingKey)).rejects.toMatchObject({ code: "unsupportedVersion" });
  });

  it("blames the key, not the transaction, when the key is unusable", async () => {
    await expect(decryptMemos(v6(NU8), "uview1notakey")).rejects.toMatchObject({ code: "invalidKey" });
  });

  it.each([
    ["truncated", v6(NU8).slice(0, -2)],
    ["v7 with a broken bundle, from NU8", v7([entry(3, `01${orchardAction}aabbccdd${flags}`)], [])],
    ["v4, which has no branch ID", `0400008085202f89${"00".repeat(20)}`],
    ["not a transaction", "zz"],
  ])("does not call a known kind of transaction too new: %s", async (_name, hex) => {
    await expect(decryptMemos(hex, viewingKey)).rejects.toMatchObject({ code: "decryptFailed" });
  });
});
