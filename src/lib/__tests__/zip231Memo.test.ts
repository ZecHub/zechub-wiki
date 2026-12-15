import { memoChunks, memoFee } from "../zip231Memo";

describe("ZIP 231 memo bundle", () => {
  it("pads to an even number of chunks, minimum 2", () => {
    expect(memoChunks(0)).toBe(2);
    expect(memoChunks(128)).toBe(2);
    expect(memoChunks(512)).toBe(2);
    expect(memoChunks(513)).toBe(4);
    expect(memoChunks(700)).toBe(4);
    expect(memoChunks(1500)).toBe(6);
    expect(memoChunks(100000)).toBe(64);
  });

  it("charges only chunks beyond the two free ones", () => {
    expect(memoFee(memoChunks(128))).toBe(0);
    expect(memoFee(memoChunks(512))).toBe(0);
    expect(memoFee(memoChunks(1024))).toBe(2000);
    expect(memoFee(memoChunks(2048))).toBe(6000);
  });
});
