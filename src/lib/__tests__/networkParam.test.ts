import {
  DEFAULT_NETWORK,
  NETWORK_PARAM,
  NETWORKS,
  networkFromParam,
  networkQuery,
} from "@/lib/networkParam";

const params = (search: string) => new URLSearchParams(search);

describe("networkFromParam", () => {
  it("defaults to mainnet when there is no query string", () => {
    expect(networkFromParam(params(""))).toBe("mainnet");
  });

  it("reads testnet from the url", () => {
    // Direct loading of a shared link: /dashboard?network=testnet
    expect(networkFromParam(params("?network=testnet"))).toBe("testnet");
  });

  it("keeps mainnet explicit in the url working", () => {
    expect(networkFromParam(params("?network=mainnet"))).toBe("mainnet");
  });

  it.each(NETWORKS)("round-trips %s through the query string", (network) => {
    // What makes a reload and the back button land on the same network.
    const query = networkQuery(network);
    expect(networkFromParam(params(query))).toBe(network);
  });

  it.each(["TESTNET", " Testnet ", "TestNet"])(
    "accepts %p case-insensitively so a hand-typed link still works",
    (value) => {
      expect(
        networkFromParam(params(`?${NETWORK_PARAM}=${encodeURIComponent(value)}`)),
      ).toBe("testnet");
    },
  );

  it.each(["", "   ", "regtest", "main", "../../etc/passwd", "<script>", "0"])(
    "falls back to mainnet for %p rather than rendering nothing",
    (value) => {
      expect(
        networkFromParam(params(`?${NETWORK_PARAM}=${encodeURIComponent(value)}`)),
      ).toBe("mainnet");
    },
  );

  it("ignores unrelated params", () => {
    expect(networkFromParam(params("?tool=converter&year=2024"))).toBe(
      "mainnet",
    );
  });

  it("treats missing search params as the default network", () => {
    expect(networkFromParam(null)).toBe("mainnet");
    expect(networkFromParam(undefined)).toBe("mainnet");
  });
});

describe("networkQuery", () => {
  it("leaves mainnet as a bare path with no param", () => {
    // Keeps every pre-existing /dashboard link byte-for-byte the same.
    expect(networkQuery("mainnet")).toBe("");
    expect(networkQuery(DEFAULT_NETWORK)).toBe("");
  });

  it("writes the network param only for testnet", () => {
    expect(networkQuery("testnet")).toBe(`?${NETWORK_PARAM}=testnet`);
  });
});
