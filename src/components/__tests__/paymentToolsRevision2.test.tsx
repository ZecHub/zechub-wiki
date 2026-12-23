import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { TextDecoder, TextEncoder } from "util";
import GetPaid from "@/app/[locale]/tools/GetPaid";
import PaymentRequestBuilder from "@/app/[locale]/tools/PaymentRequestBuilder";
import PaymentRequestWidget from "@/app/[locale]/tools/zcash-payment-widget/PaymentRequestWidget";
import PaymentUriInspector from "@/app/[locale]/tools/PaymentUriInspector";
import revision2 from "@/lib/__tests__/fixtures/revision2-addresses.json";

Object.assign(globalThis, { TextDecoder, TextEncoder });
jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

// jsdom can't start the WASM parser. Like the real one, the stub accepts every
// fixture except the address with an unknown required item.
const mockModule = {
  isZcashAddressValid: (address: string) => address !== mockUnknownRequired,
  getZcashAddressType: () => "unified",
  getAddressReceivers: () => ({ p2pkh: null, p2sh: null, sapling: null, orchard: "u1orchard", tex: null, pq: null }),
};
const mockUnknownRequired = revision2.unknownRequired;
jest.mock("@/app/[locale]/tools/hooks/useWasm", () => ({
  useWasm: () => ({ wasmError: null, wasmReady: true, wasmModule: mockModule, wasmMmoduleRef: { current: mockModule } }),
}));

const EXPIRED = "This address expired on 1 July 2026, so wallets must not pay it. Ask for a new one.";
const EXPIRES = "This address expires after block 50,000,000. Wallets must not pay it after that.";
const REQUIRED = "This address has a required item (type 0xe5) that this tool doesn't know, so it can't be used here.";

const PLACEHOLDER = /^u1\.\.\., utest/;
const tools = [
  {
    name: "Payment Request",
    open: (address: string) => {
      render(<PaymentRequestBuilder />);
      fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER), { target: { value: address } });
    },
  },
  {
    name: "Payment Request widget",
    open: (address: string) => {
      render(<PaymentRequestWidget />);
      fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER), { target: { value: address } });
    },
  },
  {
    name: "Get Paid",
    open: (address: string) => {
      render(<GetPaid wasmError={null} wasmReady wasmModule={mockModule} />);
      fireEvent.click(screen.getByRole("button", { name: "0.1 ZEC" }));
      fireEvent.change(screen.getByLabelText(/your payout address/i), { target: { value: address } });
    },
  },
];

describe.each(tools)("$name: Revision 2 Unified Addresses", ({ open }) => {
  it("stops at an expired address and says why", async () => {
    open(revision2.expiredTime);
    expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
  });

  it("notes when the address will expire", async () => {
    open(revision2.expiryHeight);
    expect(await screen.findByText(EXPIRES)).toBeInTheDocument();
  });

  it("stops at an address with an unknown required item", async () => {
    open(revision2.unknownRequired);
    expect(await screen.findByText(REQUIRED)).toBeInTheDocument();
  });
});

describe("network and pool", () => {
  it("Payment Request reads a zu address as shielded and on mainnet", async () => {
    tools[0].open(revision2.shieldedOnly);
    expect(await screen.findByText(/🟢 Mainnet/)).toBeInTheDocument();
    expect(screen.getByText(/✦ Shielded/)).toBeInTheDocument();
  });

  it("Payment Request reads a tu address with Orchard as shielded, and one without as transparent", async () => {
    tools[0].open(revision2.postQuantumAndOrchard);
    expect(await screen.findByText(/✦ Shielded/)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER), { target: { value: revision2.postQuantum } });
    expect(await screen.findByText("◇ Transparent address")).toBeInTheDocument();
  });

  it("Get Paid reads a zu address as shielded, and lets only a payable address make a link", async () => {
    tools[2].open(revision2.shieldedOnly);
    expect(await screen.findByText("Valid mainnet address (shielded).")).toBeInTheDocument();
    const create = screen.getByRole("button", { name: "Create request link" });
    expect(create).toBeEnabled();
    fireEvent.change(screen.getByLabelText(/your payout address/i), { target: { value: revision2.expiredTime } });
    expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
    expect(create).toBeDisabled();
  });
});

describe("Payment URI Inspector", () => {
  it("does not blame the checksum for an unknown required item", async () => {
    render(<PaymentUriInspector />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: `zcash:${revision2.unknownRequired}?amount=1` } });
    expect(await screen.findByText(REQUIRED, { exact: false })).toBeInTheDocument();
    expect(screen.queryByText(/fails its checksum/)).not.toBeInTheDocument();
  });
});
