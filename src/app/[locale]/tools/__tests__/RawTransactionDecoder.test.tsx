import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import RawTransactionDecoder from "../RawTransactionDecoder";
import type { RawTransactionDecoderMessages } from "../tool-messages";

const MESSAGES: RawTransactionDecoderMessages = {
  privacyNotice: "Decoded locally in your browser.",
  inputLabel: "Raw transaction hex",
  inputPlaceholder: "Paste raw hex",
  networkLabel: "Network",
  decodeButton: "Decode transaction",
  clearButton: "Clear",
  resultLabel: "Decoded transaction",
  versionLabel: "Version",
  sizeLabel: "Size",
  sizeValue: "{size} bytes",
  transparentInputs: "Transparent inputs",
  transparentOutputs: "Transparent outputs",
  orchardActions: "Orchard actions",
  ironwoodActions: "Ironwood actions",
  showDecodedFields: "Show decoded fields",
  errors: {
    invalidHex: "Invalid hex error",
    tooShort: "Too short error",
    tooLarge: "Too large error",
    unsupportedVersion: "Unsupported version {version}",
    trailingData: "Trailing data error",
    malformed: "Malformed transaction error",
    decodeFailed: "Generic decode failed",
  },
};

const P2PKH_SCRIPT = "76a914" + "11".repeat(20) + "88ac";
const P2SH_SCRIPT = "a914" + "22".repeat(20) + "87";

const V1_WITH_ADDRESSES = [
  "01000000",
  "00",
  "02",
  "00e1f50500000000",
  "19",
  P2PKH_SCRIPT,
  "00e1f50500000000",
  "17",
  P2SH_SCRIPT,
  "00000000",
].join("");

const V7_HEADER = "0700008020a387879230e14200000000";

function buildV7PqTransparentTx(): string {
  // 1 PQ input + 1 PQ output
  const pqIn = "aa".repeat(32) + "00000000" + "ffffffff"; // 40 bytes
  const pqOut = "00e1f50500000000" + "0001" + "bb".repeat(32); // 42 bytes
  const effect = "00" + "00" + "01" + pqIn + "01" + pqOut + "00000000"; // 90 bytes = 0x5a
  const auth = "00" + "01aa"; // sighashInfo len 0, script len 1 (0xaa) -> 3 bytes
  return [
    V7_HEADER,
    "00",
    "01",
    "0000",
    (effect.length / 2).toString(16).padStart(2, "0"),
    effect,
    "01",
    "0000",
    (auth.length / 2).toString(16).padStart(2, "0"),
    auth,
  ].join("");
}

describe("RawTransactionDecoder", () => {
  it("re-decodes transparent addresses immediately when switching between mainnet and testnet", () => {
    render(<RawTransactionDecoder messages={MESSAGES} locale="en" />);

    fireEvent.change(screen.getByLabelText("Raw transaction hex"), {
      target: { value: V1_WITH_ADDRESSES },
    });
    fireEvent.click(screen.getByRole("button", { name: "Decode transaction" }));

    const pre = screen.getByText(/"pubkeyhash"/);
    expect(pre.textContent).toMatch(/"address": "t1/);
    expect(pre.textContent).toMatch(/"address": "t3/);

    fireEvent.change(screen.getByLabelText("Network"), {
      target: { value: "testnet" },
    });

    const updatedPre = screen.getByText(/"pubkeyhash"/);
    expect(updatedPre.textContent).toMatch(/"address": "tm/);
    expect(updatedPre.textContent).toMatch(/"address": "t2/);
    expect(updatedPre.textContent).not.toMatch(/"address": "t1/);
  });

  it("clears stale decoded results when the transaction hex is edited", () => {
    render(<RawTransactionDecoder messages={MESSAGES} locale="en" />);

    const input = screen.getByLabelText("Raw transaction hex");
    fireEvent.change(input, { target: { value: V1_WITH_ADDRESSES } });
    fireEvent.click(screen.getByRole("button", { name: "Decode transaction" }));
    expect(screen.getByRole("region", { name: "Decoded transaction" })).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "01000000000000000000" } });
    expect(screen.queryByRole("region", { name: "Decoded transaction" })).not.toBeInTheDocument();
  });

  it("counts v7 PQ transparent inputs and outputs in the summary cards", () => {
    render(<RawTransactionDecoder messages={MESSAGES} locale="en" />);

    fireEvent.change(screen.getByLabelText("Raw transaction hex"), {
      target: { value: buildV7PqTransparentTx() },
    });
    fireEvent.click(screen.getByRole("button", { name: "Decode transaction" }));

    const inputsDt = screen.getByText("Transparent inputs");
    const outputsDt = screen.getByText("Transparent outputs");
    expect(inputsDt.nextElementSibling).toHaveTextContent("1");
    expect(outputsDt.nextElementSibling).toHaveTextContent("1");
  });

  it("maps malformed v7 and non-overwintered errors to the malformed message instead of decodeFailed", () => {
    render(<RawTransactionDecoder messages={MESSAGES} locale="en" />);

    const cases = [
      // Zero v7 value pool delta
      V7_HEADER + "01050000000000000000000000",
      // Trailing bytes in v7 transparent effecting payload
      V7_HEADER + "000100000500000000ff00",
      // v7 transparent bundle without inputs must not have auth data
      V7_HEADER + "00010000040000000001000000",
      // Non-overwintered v5 header
      "05000000" + "00".repeat(16),
    ];

    const input = screen.getByLabelText("Raw transaction hex");
    const button = screen.getByRole("button", { name: "Decode transaction" });

    for (const badHex of cases) {
      fireEvent.change(input, { target: { value: badHex } });
      fireEvent.click(button);
      expect(screen.getByRole("alert")).toHaveTextContent("Malformed transaction error");
    }
  });
});
