import { fireEvent, render, screen } from "@testing-library/react";
import MemoDecryptor from "@/app/[locale]/tools/MemoDecryptor";
import en from "../../../dictionaries/en.json";
import { decryptMemos, MemoDecryptError } from "@/lib/memoDecoder";

// The decoder itself is tested against the real WASM in src/lib/__tests__/memoDecoder.test.ts.
jest.mock("@/lib/memoDecoder", () => ({
  ...jest.requireActual("@/lib/memoDecoder"),
  decryptMemos: jest.fn(),
}));

const messages = en.toolsPage.memoDecryptor;

function decrypt() {
  render(<MemoDecryptor messages={messages} locale="en" />);
  fireEvent.click(screen.getByLabelText(messages.rawHexSource));
  fireEvent.change(screen.getByLabelText(messages.rawHexLabel), { target: { value: "0500" } });
  fireEvent.change(screen.getByLabelText(messages.viewingKeyLabel), { target: { value: "uview1test" } });
  fireEvent.click(screen.getByRole("button", { name: messages.submitButton }));
}

describe("MemoDecryptor", () => {
  it("shows every memo with its exact amount and pool", async () => {
    jest.mocked(decryptMemos).mockResolvedValue([
      { memo: "first", zatoshis: 10_000, pool: "orchard" },
      { memo: "second", zatoshis: 123_456_789, pool: "ironwood" },
    ]);
    decrypt();

    const results = await screen.findAllByRole("region", { name: new RegExp(messages.decryptedMemoLabel) });
    expect(results.map((r) => r.textContent)).toEqual([
      "Amount received: 0.0001 ZEC (Orchard)first",
      "Amount received: 1.23456789 ZEC (Ironwood)second",
    ]);
  });

  it("doesn't round the largest amounts either", async () => {
    jest.mocked(decryptMemos).mockResolvedValue([
      { memo: "all of it", zatoshis: 2_099_999_999_999_999, pool: "ironwood" },
    ]);
    decrypt();

    expect(await screen.findByRole("region")).toHaveTextContent("20,999,999.99999999 ZEC");
  });

  it("explains that Sapling memos can't be read", async () => {
    jest.mocked(decryptMemos).mockRejectedValue(new MemoDecryptError("saplingUnsupported"));
    decrypt();

    expect(await screen.findByRole("alert")).toHaveTextContent(/Sapling/);
  });

  it("falls back to the general message for an unexpected error", async () => {
    jest.mocked(decryptMemos).mockRejectedValue(new Error("wasm fetch failed"));
    decrypt();

    expect(await screen.findByRole("alert")).toHaveTextContent(messages.errors.decryptFailed);
  });
});
