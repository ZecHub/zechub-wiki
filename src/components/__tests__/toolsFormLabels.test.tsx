import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PaymentRequestBuilder from "@/app/[locale]/tools/PaymentRequestBuilder";
import PaymentRequestWidget from "@/app/[locale]/tools/zcash-payment-widget/PaymentRequestWidget";
import AddressDecoder from "@/app/[locale]/tools/AddressDecoder";
import { TextEncoder } from "util";

// The memo byte counter uses TextEncoder, which jsdom doesn't provide.
if (typeof global.TextEncoder === "undefined") {
  global.TextEncoder = TextEncoder as typeof global.TextEncoder;
}

// The real hook fetches and instantiates the zaddr WASM parser, which jsdom
// can't do. The stub accepts mainnet transparent and Sapling prefixes only.
const mockWasmModuleRef = {
  current: {
    isZcashAddressValid: (addr: string) => /^(t1|t3|zs1)/.test(addr),
    getZcashAddressType: (addr: string) =>
      addr.startsWith("zs1") ? "sapling" : "p2pkh",
  },
};
jest.mock(
  "@dismad/zaddr-wasm-parser/zaddr_wasm_parser_bg.js",
  () => ({
    __wbg_set_wasm: () => {},
    isZcashAddressValid: (addr: string) => /^(t1|t3|zs1)/.test(addr),
    getZcashAddressType: () => "p2pkh",
    getAddressReceivers: () => ({
      p2pkh: null,
      p2sh: null,
      sapling: null,
      orchard: null,
      tex: null,
    }),
  }),
);
jest.mock("@/app/[locale]/tools/hooks/useWasm", () => ({
  useWasm: () => ({
    wasmError: null,
    wasmReady: true,
    wasmMmoduleRef: mockWasmModuleRef,
  }),
}));

const T_ADDR = "t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs";
const Z_ADDR = "zs1testaddressforlabelsonly";

describe("/tools form labels and the address error", () => {
  describe("Payment Request builder", () => {
    it("names every field by its visible label", async () => {
      const user = userEvent.setup();
      render(<PaymentRequestBuilder />);

      const address = screen.getByLabelText("Recipient Address:");
      expect(address).toHaveAttribute("type", "text");
      expect(screen.getByLabelText("Amount (ZEC)")).toHaveAttribute(
        "type",
        "number",
      );
      expect(screen.getByLabelText("Label")).toHaveAttribute(
        "placeholder",
        "Recipient name",
      );
      expect(screen.getByLabelText("Message (public note)")).toHaveAttribute(
        "placeholder",
        "What's this payment for?",
      );

      // The memo field only exists for shielded addresses.
      await user.type(address, Z_ADDR);
      expect(screen.getByLabelText("Encrypted Memo").tagName).toBe("TEXTAREA");
    });

    it("marks an invalid address and announces the error", async () => {
      const user = userEvent.setup();
      render(<PaymentRequestBuilder />);

      const address = screen.getByLabelText("Recipient Address:");
      expect(address).not.toHaveAttribute("aria-invalid");
      await user.type(address, "notanaddress");

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Not a valid Zcash address");
      expect(address).toHaveAttribute("aria-invalid", "true");
      expect(address).toHaveAccessibleDescription("Not a valid Zcash address");

      await user.clear(address);
      await user.type(address, T_ADDR);
      await waitFor(() =>
        expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
      );
      expect(address).not.toHaveAttribute("aria-invalid");
      expect(address).not.toHaveAttribute("aria-describedby");
    });
  });

  describe("Payment Request widget", () => {
    it("names every field, including the Theme and Currency drop-downs", () => {
      render(<PaymentRequestWidget />);

      expect(screen.getByLabelText("Recipient Address:")).toHaveAttribute(
        "type",
        "text",
      );
      expect(screen.getByLabelText("Label")).toHaveAttribute(
        "placeholder",
        "Payment objective",
      );
      expect(screen.getByLabelText("Amount")).toHaveAttribute("type", "number");
      expect(screen.getByRole("combobox", { name: "Theme" })).toHaveValue(
        "light",
      );
      expect(screen.getByRole("combobox", { name: "Currency" })).toHaveValue(
        "usd",
      );
    });

    it("marks an invalid address and announces the error", async () => {
      const user = userEvent.setup();
      render(<PaymentRequestWidget />);

      const address = screen.getByLabelText("Recipient Address:");
      await user.type(address, "notanaddress");

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Not a valid Zcash address");
      expect(address).toHaveAttribute("aria-invalid", "true");
      expect(address).toHaveAccessibleDescription("Not a valid Zcash address");
    });
  });

  describe("Address Decoder", () => {
    // The decoder loads the WASM itself (fetch + WebAssembly), not through
    // useWasm, so stub those two and the JS bindings it imports.
    beforeEach(() => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
      }) as unknown as typeof fetch;
      jest
        .spyOn(WebAssembly, "compile")
        .mockResolvedValue({} as WebAssembly.Module);
      jest.spyOn(WebAssembly.Module, "imports").mockReturnValue([]);
      jest
        .spyOn(WebAssembly, "instantiate")
        .mockResolvedValue({ exports: {} } as never);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it("names the address field by its visible label", async () => {
      render(<AddressDecoder />);
      const address = screen.getByLabelText("Zcash Address");
      expect(address).toHaveAttribute("type", "text");
      await waitFor(() => expect(address).toBeEnabled());
    });

    it("marks an invalid address and announces the error", async () => {
      const user = userEvent.setup();
      render(<AddressDecoder />);
      const address = screen.getByLabelText("Zcash Address");
      await waitFor(() => expect(address).toBeEnabled());

      await user.type(address, "notanaddress");
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Not a valid Zcash address");
      expect(address).toHaveAttribute("aria-invalid", "true");
      expect(address).toHaveAccessibleDescription("Not a valid Zcash address");
    });
  });
});
