import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { TextEncoder } from "util";
import PaymentRequestBuilder from "../PaymentRequestBuilder";

if (typeof globalThis.TextEncoder === "undefined") {
  globalThis.TextEncoder = TextEncoder as typeof globalThis.TextEncoder;
}

const wasmModule = { isZcashAddressValid: () => true };
const mockWasm = {
  wasmError: null,
  wasmModule,
  wasmMmoduleRef: { current: wasmModule },
  wasmReady: true,
};

jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
jest.mock("../hooks/useWasm", () => ({ useWasm: () => mockWasm }));
jest.mock("../helper", () => ({
  detectZcashNetwork: () => "mainnet",
  validateZcashAddress: () => ({ valid: true, addressType: "test" }),
}));
jest.mock("../GetPaid", () => ({ __esModule: true, default: () => null }));
jest.mock("../PaymentQRCode", () => ({ __esModule: true, default: () => null }));

const SHIELDED = "u1" + "q".repeat(140);
const TRANSPARENT = "t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs";

function type(placeholder: RegExp, value: string) {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
  // Addresses are checked 200 ms after the last change.
  act(() => { jest.advanceTimersByTime(250); });
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("PaymentRequestBuilder", () => {
  it("leaves the memo out after switching to a transparent address", () => {
    render(<PaymentRequestBuilder />);

    type(/u1\.\.\./, SHIELDED);
    type(/^0\.00$/, "0.5");
    type(/Private memo/, "Thanks for lunch");
    expect(document.body).toHaveTextContent(`zcash:${SHIELDED}`);
    expect(document.body).toHaveTextContent("memo=");

    type(/u1\.\.\./, TRANSPARENT);
    expect(document.body).toHaveTextContent(`zcash:${TRANSPARENT}?amount=0.5`);
    expect(document.body).not.toHaveTextContent("memo=");
    expect(screen.getByText(/your memo is left out/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy Payment URI/ })).toBeEnabled();

    // The memo was only left out, not lost.
    type(/u1\.\.\./, SHIELDED);
    expect(screen.getByPlaceholderText(/Private memo/)).toHaveValue("Thanks for lunch");
    expect(document.body).toHaveTextContent("memo=");
  });
});
