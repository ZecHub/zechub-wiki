import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import Faucet, { normalizeTestnetAddress } from "../Faucet";

const SAPLING = "ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez";
const TRANSPARENT = "tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU";

// Same answers as @dismad/zaddr-wasm-parser for these inputs: the Sapling
// testnet address is valid in lowercase and in all-uppercase form.
jest.mock("../hooks/useWasm", () => ({
  useWasm: () => ({
    wasmReady: true,
    wasmError: null,
    wasmModule: null,
    wasmMmoduleRef: {
      current: {
        is_valid_zcash_address: (address: string) =>
          address === "ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez" ||
          address === "ZTESTSAPLING10YY2EX5DCQKCLHC7Z7YRNJQ2Z6FEYJAD56PTWLFGMY77DMAQQRL9GYHPRDX59QGMSNYFSKA2KEZ" ||
          address === "tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU",
      },
    },
  }),
}));

const fetchMock = jest.fn();

function claimResponse(id: string) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ request_id: id, status: "confirmed", txid: "abc" }),
  };
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

async function submit(value: string) {
  render(<Faucet />);
  fireEvent.change(screen.getByLabelText("Testnet Sapling or Unified Address"), { target: { value } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Request testnet ZEC" }));
  });
}

describe("normalizeTestnetAddress", () => {
  it("lowercases an all-uppercase Bech32 testnet address and trims it", () => {
    expect(normalizeTestnetAddress("  " + SAPLING.toUpperCase() + " ")).toBe(SAPLING);
    expect(normalizeTestnetAddress("UTEST1QQQQ")).toBe("utest1qqqq");
  });

  it("leaves lowercase, mixed-case and Base58 addresses unchanged", () => {
    expect(normalizeTestnetAddress(SAPLING)).toBe(SAPLING);
    expect(normalizeTestnetAddress("Ztestsapling10yy")).toBe("Ztestsapling10yy");
    expect(normalizeTestnetAddress(TRANSPARENT)).toBe(TRANSPARENT);
    expect(normalizeTestnetAddress(TRANSPARENT.toUpperCase())).toBe(TRANSPARENT.toUpperCase());
  });
});

describe("Faucet", () => {
  it("submits an uppercase Sapling testnet address as its lowercase form", async () => {
    fetchMock.mockResolvedValue(
      claimResponse("req_1"),
    );
    await submit(SAPLING.toUpperCase());
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/faucet/claim");
    expect(JSON.parse(init.body)).toEqual({ network: "testnet", address: SAPLING });
    expect(screen.queryByText("Enter a valid Zcash testnet Sapling or Unified address.")).not.toBeInTheDocument();
  });

  it("still submits a lowercase Sapling testnet address", async () => {
    fetchMock.mockResolvedValue(
      claimResponse("req_2"),
    );
    await submit(SAPLING);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).address).toBe(SAPLING);
  });

  it("still rejects a mainnet address without calling the faucet", async () => {
    await submit("tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU".replace(/^tm/, "t1"));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
