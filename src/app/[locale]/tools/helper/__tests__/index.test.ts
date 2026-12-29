import { detectZcashNetwork } from "../index";

describe("detectZcashNetwork", () => {
  it("detects mainnet ZIP-320 TEX addresses", () => {
    expect(detectZcashNetwork("tex1s2rt77ggcyr4rn0kfktll9m9wsxlv4t6uhpldk")).toBe(
      "mainnet",
    );
  });

  it("detects testnet ZIP-320 TEX addresses", () => {
    expect(
      detectZcashNetwork("textest1s2rt77ggcyr4rn0kfktll9m9wsxlv4t6uhpldk"),
    ).toBe("testnet");
  });

  it("detects testnet P2SH (t2) addresses as testnet", () => {
    expect(detectZcashNetwork("t26YqBabLj2kpZUPd3xCBhVHucMSV83GWSw")).toBe(
      "testnet",
    );
  });

  it("still detects existing testnet address prefixes", () => {
    expect(detectZcashNetwork("tm9iMLAuYMzJ6jtFLcA7rzUmfreCV2z6vys")).toBe(
      "testnet",
    );
    expect(
      detectZcashNetwork("utest1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29"),
    ).toBe("testnet");
    expect(
      detectZcashNetwork(
        "ztestsapling1knwqq0y5x0kf0jjyw6jswpzw7xjq0dt3wtcvguxr7v7t7cnv2cxnprqymvyjr8t7t9x0ny8t6ct",
      ),
    ).toBe("testnet");
  });

  it("still detects existing mainnet address prefixes", () => {
    expect(detectZcashNetwork("t1VpMigELggqi6TBghQNehqspAcBBDYvRQC")).toBe(
      "mainnet",
    );
    expect(
      detectZcashNetwork(
        "zs1znewaqucqpc372x6ajmfnmkmxsafnc3fuxmg6g5kq3mkvkv8ufx9hgx9vgcrqncqm3umz56a7pd",
      ),
    ).toBe("mainnet");
    expect(
      detectZcashNetwork("u1p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29"),
    ).toBe("mainnet");
  });

  it("detects mainnet P2SH (t3) transparent addresses", () => {
    // A valid mainnet P2SH / multisig address. Before this was recognized it
    // fell through to "unknown", which the payment tools render as "Testnet".
    expect(detectZcashNetwork("t3ev37Q2uL1sfTsiJQJiWJoFzQpDhmnUwYo")).toBe(
      "mainnet",
    );
  });

  it.each([
    ["zu1", "mainnet"],
    ["tu1", "mainnet"],
    ["zutest1", "testnet"],
    ["tutest1", "testnet"],
  ])("detects %s addresses (ZIP 316 Revision 2) as %s", (prefix, network) => {
    expect(detectZcashNetwork(`${prefix}p0906hsww2yq77l249qj4swj72n9q3t0a6k9d7a2y29`)).toBe(network);
  });

  it("returns unknown for unrecognized or empty input", () => {
    expect(detectZcashNetwork("")).toBe("unknown");
    expect(detectZcashNetwork("not-a-zcash-address")).toBe("unknown");
    expect(detectZcashNetwork("bc1qxyz")).toBe("unknown");
  });
});
