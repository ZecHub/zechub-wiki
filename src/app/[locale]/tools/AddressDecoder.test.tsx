import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import AddressDecoder from "./AddressDecoder";

jest.mock("@dismad/zaddr-wasm-parser/zaddr_wasm_parser_bg.js", () => ({
  __wbg_set_wasm: jest.fn(),
  isZcashAddressValid: jest.fn(() => true),
  getZcashAddressType: jest.fn(() => "Unified Address"),
  getAddressReceivers: jest.fn(() => ({
    p2pkh: "t1-transparent-receiver",
    p2sh: null,
    sapling: null,
    orchard: "u1-orchard-receiver",
    tex: null,
    pq: null,
  })),
}));

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
const originalFetch = global.fetch;

beforeEach(() => {
  jest.useFakeTimers();
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    arrayBuffer: async () => new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]).buffer,
  }) as jest.Mock;
});

afterEach(() => {
  cleanup();
  jest.clearAllTimers();
  jest.useRealTimers();
  global.fetch = originalFetch;
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

async function renderDecodedAddress(writeText: jest.Mock) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  render(<AddressDecoder />);
  await act(async () => {});
  const input = await screen.findByPlaceholderText(/Paste any Zcash address/);
  fireEvent.change(input, { target: { value: "u1-example-address" } });
  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  expect(await screen.findByText("Transparent (P2PKH)")).toBeInTheDocument();
}

async function copyReceiver(label: string) {
  await act(async () => {
    fireEvent.click(screen.getAllByRole("button", { name: label })[0]);
  });
}

describe("AddressDecoder clipboard feedback", () => {
  it("shows success only after a receiver is copied successfully", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    await renderDecodedAddress(writeText);

    await copyReceiver("Copy");

    expect(writeText).toHaveBeenCalledWith("t1-transparent-receiver");
    expect(screen.getAllByRole("button", { name: "Copied" })).toHaveLength(1);
  });

  it("does not show success when clipboard writing fails", async () => {
    const writeText = jest.fn().mockRejectedValue(new Error("Permission denied"));
    await renderDecodedAddress(writeText);

    await copyReceiver("Copy");

    expect(screen.queryByRole("button", { name: "Copied" })).not.toBeInTheDocument();
  });

  it("replaces the previous timer and clears feedback on unmount", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    const { unmount } = render(<AddressDecoder />);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    await act(async () => {});
    const input = await screen.findByPlaceholderText(/Paste any Zcash address/);
    fireEvent.change(input, { target: { value: "u1-example-address" } });
    await act(async () => jest.advanceTimersByTime(200));
    await screen.findByText("Transparent (P2PKH)");

    await copyReceiver("Copy");
    act(() => jest.advanceTimersByTime(1500));
    await copyReceiver("Copy");
    act(() => jest.advanceTimersByTime(500));
    expect(screen.getAllByRole("button", { name: "Copied" })).toHaveLength(1);
    act(() => jest.advanceTimersByTime(1499));
    expect(screen.getAllByRole("button", { name: "Copied" })).toHaveLength(1);
    act(() => jest.advanceTimersByTime(1));
    expect(screen.queryByRole("button", { name: "Copied" })).not.toBeInTheDocument();

    await copyReceiver("Copy");
    const timerCount = jest.getTimerCount();
    expect(timerCount).toBeGreaterThan(0);
    unmount();
    expect(jest.getTimerCount()).toBe(timerCount - 1);
  });
});
