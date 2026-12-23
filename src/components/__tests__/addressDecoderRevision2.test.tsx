import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import AddressDecoder from "@/app/[locale]/tools/AddressDecoder";
import revision2 from "@/lib/__tests__/fixtures/revision2-addresses.json";

// jsdom can't fetch or start the WASM parser. The stub returns what the real one
// does: unknown receivers come back in the pq field as "unknown:0x...".
let mockValid = true;
let mockReceivers: Record<string, string> = {};
jest.mock("@dismad/zaddr-wasm-parser/zaddr_wasm_parser_bg.js", () => ({
  __wbg_set_wasm: () => {},
  isZcashAddressValid: () => mockValid,
  getZcashAddressType: () => "unified",
  getAddressReceivers: () => mockReceivers,
}));
beforeEach(() => {
  mockValid = true;
  mockReceivers = {};
});

const original = { fetch: globalThis.fetch, wasm: globalThis.WebAssembly };
beforeAll(() => {
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
  globalThis.WebAssembly = {
    compile: async () => ({}),
    instantiate: async () => ({ exports: {} }),
    Module: { imports: () => [] },
  } as unknown as typeof WebAssembly;
});
afterAll(() => {
  globalThis.fetch = original.fetch;
  globalThis.WebAssembly = original.wasm;
});

async function decode(address: string, wait = "Full Address") {
  render(<AddressDecoder />);
  const input = await screen.findByPlaceholderText(/Paste any Zcash address/);
  fireEvent.change(input, { target: { value: address } });
  await screen.findByText(wait);
}

describe("Address Decoder: Revision 2 Unified Addresses", () => {
  it.each([
    ["Unified, shielded only", revision2.shieldedOnly],
    ["Unified, can be paid transparently", revision2.transparentAndOrchard],
    ["Unified", revision2.orchardOnlyTu],
    ["Unified, shielded only (testnet)", revision2.testnetShieldedOnly],
  ])("labels an address without a post-quantum receiver: %s", async (label, address) => {
    await decode(address);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText(/post-quantum/i)).not.toBeInTheDocument();
  });

  it.each([revision2.postQuantum, revision2.postQuantumAndOrchard])("labels a post-quantum receiver", async (address) => {
    await decode(address);
    expect(screen.getByText("Unified, post-quantum transparent receiver")).toBeInTheDocument();
  });

  it("says when an address expires or has expired", async () => {
    await decode(revision2.expiredTime);
    expect(screen.getByText(/This address expired on 1 July 2026/)).toBeInTheDocument();
  });

  it("gives the block after which an address expires", async () => {
    await decode(revision2.expiryHeight);
    expect(screen.getByText(/expires after block 50,000,000/)).toBeInTheDocument();
  });

  it("gives the date on which an address will expire", async () => {
    await decode(revision2.futureTime);
    expect(screen.getByText(/This address expires on 1 January 2100/)).toBeInTheDocument();
  });

  it.each([
    ["a tu address", revision2.unknownReceiver, "unknown:0x05"],
    ["a u1 address", revision2.revision0UnknownReceiver, "unknown:0xfffc"],
  ])("does not call an unknown receiver of %s post-quantum", async (_name, address, found) => {
    mockReceivers = { orchard: "u1orchard", pq: found };
    await decode(address);
    expect(screen.getByText("Not recognised by this tool")).toBeInTheDocument();
    expect(screen.getByText(found)).toBeInTheDocument();
    expect(screen.queryByText(/post-quantum/i)).not.toBeInTheDocument();
  });

  it("names unknown metadata, which the parser leaves out", async () => {
    await decode(revision2.unknownMetadata);
    expect(screen.getByText("unknown:0xc5")).toBeInTheDocument();
  });

  it("says why an address with an unknown required item can't be decoded", async () => {
    mockValid = false;
    await decode(
      revision2.unknownRequired,
      "This address has a required item (type 0xe5) that this tool doesn't know, so it can't be used here.",
    );
    expect(screen.queryByText("Not a valid Zcash address")).not.toBeInTheDocument();
  });
});
