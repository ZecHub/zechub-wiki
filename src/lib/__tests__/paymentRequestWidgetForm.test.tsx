import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockFetchZecPrice = jest.fn();
const mockResolveQRCode = jest.fn();
let mockWasmReady = true;
const mockWasmModuleRef: {
  current: {
    isZcashAddressValid: jest.Mock;
    getZcashAddressType: jest.Mock;
  } | null;
} = {
  current: null,
};

jest.mock("@/app/[locale]/tools/hooks/useWasm", () => ({
  useWasm: () => ({
    wasmMmoduleRef: mockWasmModuleRef,
    wasmReady: mockWasmReady,
  }),
}));

jest.mock("@/app/[locale]/tools/helper", () => ({
  detectZcashNetwork: (addr: string) =>
    addr.startsWith("utest") || addr.startsWith("tm") ? "testnet" : "mainnet",
  fetchZecPrice: (...args: unknown[]) => mockFetchZecPrice(...args),
  resolveQRCode: (...args: unknown[]) => mockResolveQRCode(...args),
}));

jest.mock(
  "@/app/[locale]/tools/zcash-payment-widget/WidgetButtonTrigger",
  () => ({
    __esModule: true,
    default: ({ config }: { config: { qrData?: string; amount: number } }) => (
      <div data-testid="widget-demo" data-qr={config.qrData ?? ""}>
        Demo {config.amount}
      </div>
    ),
  }),
);

import PaymentRequestWidget from "@/app/[locale]/tools/zcash-payment-widget/PaymentRequestWidget";
import PaymentRequestWidgetCodeSnippet from "@/app/[locale]/tools/zcash-payment-widget/PaymentRequestWidgetCodeSnippet";

const VALID_ADDR = "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC";

describe("PaymentRequestWidget form controls and validation", () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    mockFetchZecPrice.mockReset();
    mockResolveQRCode.mockReset();
    mockWasmReady = true;
    mockWasmModuleRef.current = {
      isZcashAddressValid: jest.fn((addr: string) => addr === VALID_ADDR),
      getZcashAddressType: jest.fn(() => "Transparent P2PKH"),
    };
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    consoleErrorSpy.mockRestore();
  });

  it("enables Theme and Currency selects once the address is valid without requiring a label or amount", () => {
    render(<PaymentRequestWidget />);

    const addressInput = screen.getByPlaceholderText(/u1\.\.\./i);
    const selects = document.querySelectorAll("select");
    const themeSelect = selects[0] as HTMLSelectElement;
    const currencySelect = selects[1] as HTMLSelectElement;

    expect(themeSelect).toBeDisabled();
    expect(currencySelect).toBeDisabled();

    fireEvent.change(addressInput, { target: { value: VALID_ADDR } });
    act(() => {
      jest.advanceTimersByTime(350);
    });

    expect(themeSelect).toBeEnabled();
    expect(currencySelect).toBeEnabled();

    fireEvent.change(currencySelect, { target: { value: "zec" } });
    expect(currencySelect.value).toBe("zec");
  });

  it("clears stale validation status when the address is cleared and validates after WASM finishes loading", () => {
    mockWasmReady = false;
    mockWasmModuleRef.current = null;

    const { rerender } = render(<PaymentRequestWidget />);
    const addressInput = screen.getByPlaceholderText(/u1\.\.\./i);

    fireEvent.change(addressInput, { target: { value: VALID_ADDR } });
    act(() => {
      jest.advanceTimersByTime(350);
    });
    expect(screen.queryByText(/Transparent P2PKH/i)).not.toBeInTheDocument();

    mockWasmReady = true;
    mockWasmModuleRef.current = {
      isZcashAddressValid: jest.fn((addr: string) => addr === VALID_ADDR),
      getZcashAddressType: jest.fn(() => "Transparent P2PKH"),
    };
    rerender(<PaymentRequestWidget />);

    act(() => {
      jest.advanceTimersByTime(350);
    });
    expect(screen.getByText(/Transparent P2PKH/i)).toBeInTheDocument();

    fireEvent.change(addressInput, { target: { value: "" } });
    expect(screen.queryByText(/Transparent P2PKH/i)).not.toBeInTheDocument();
  });

  it("shows an inline alert and does not render a broken widget when QR generation fails", async () => {
    jest.useRealTimers();
    mockFetchZecPrice.mockResolvedValue({
      ok: true,
      json: async () => ({
        data: { amount: 1.5, rate: "40", source: "coingecko" },
      }),
    });
    mockResolveQRCode.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "QR failed" }),
    });

    render(<PaymentRequestWidget />);

    fireEvent.change(screen.getByPlaceholderText(/u1\.\.\./i), {
      target: { value: VALID_ADDR },
    });
    await waitFor(() => {
      expect(screen.getByText(/Transparent P2PKH/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText("0.00"), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Generate Button/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Failed to generate/i,
    );
    expect(screen.queryByTestId("widget-demo")).not.toBeInTheDocument();
  });
});

describe("PaymentRequestWidgetCodeSnippet", () => {
  it("quotes src and matches the default label between preview and clipboard", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <PaymentRequestWidgetCodeSnippet
        config={{
          address: VALID_ADDR,
          amount: 1.25,
          zecUsdRate: 40,
          label: "",
          apiBase: "https://zechub.wiki/api",
          theme: "dark",
          target: "#zcash-pay",
          disabled: false,
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Copy/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));

    const copiedDefault = writeText.mock.calls[0][0] as string;
    expect(copiedDefault).toMatch(/src="[^"]+"/);
    expect(copiedDefault).toContain('data-label="Pay with Zcash"');
    expect(document.querySelector("pre code")?.textContent).toMatch(
      /src="[^"]+"/,
    );
  });

  it("escapes quotes, ampersands, and angle brackets in copied and rendered attributes", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <PaymentRequestWidgetCodeSnippet
        config={{
          address: VALID_ADDR,
          amount: 1.25,
          zecUsdRate: 40,
          label: 'Coffee "Large" & <Tea>',
          apiBase: "https://zechub.wiki/api",
          theme: "light",
          target: "#zcash-pay",
          disabled: false,
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Copy/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));

    const copiedEscaped = writeText.mock.calls[0][0] as string;
    expect(copiedEscaped).toContain(
      'data-label="Coffee &quot;Large&quot; &amp; &lt;Tea&gt;"',
    );
    expect(copiedEscaped).not.toContain('data-label="Coffee "Large"');
    expect(document.querySelector("pre code")?.textContent).toContain(
      'data-label="Coffee &quot;Large&quot; &amp; &lt;Tea&gt;"',
    );
  });
});
