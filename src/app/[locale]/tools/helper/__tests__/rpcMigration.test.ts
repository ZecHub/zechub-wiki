import {
  RPC_MIGRATION_CATALOG,
  filterMigrationCatalog,
  scanMigrationSnippet,
} from "../rpcMigration";

describe("RPC_MIGRATION_CATALOG", () => {
  it("contains all 163 unique entries with expected origin breakdown", () => {
    expect(RPC_MIGRATION_CATALOG).toHaveLength(163);

    const ids = new Set(RPC_MIGRATION_CATALOG.map((item) => item.id));
    expect(ids.size).toBe(163);

    const byOrigin = {
      zcashd_legacy: 0,
      zebra_new: 0,
      zallet_new: 0,
      integration: 0,
    };
    for (const item of RPC_MIGRATION_CATALOG) {
      byOrigin[item.origin] += 1;
      expect(item.method.length).toBeGreaterThan(0);
      expect(item.summary.length).toBeGreaterThan(0);
    }

    expect(byOrigin).toEqual({
      zcashd_legacy: 135,
      zebra_new: 5,
      zallet_new: 14,
      integration: 9,
    });
  });

  it("marks pool-restricted and excluded zcashd-compat sidecar methods", () => {
    const restricted = RPC_MIGRATION_CATALOG.filter(
      (item) => item.sidecarCompat === "pool_restricted",
    );
    const excluded = RPC_MIGRATION_CATALOG.filter(
      (item) => item.sidecarCompat === "excluded",
    );

    expect(restricted.map((item) => item.method).sort()).toEqual([
      "z_mergetoaddress",
      "z_sendmany",
      "z_shieldcoinbase",
    ]);
    expect(restricted.every((item) => item.sidecarMarker === "†")).toBe(true);

    expect(excluded).toHaveLength(6);
    expect(excluded.every((item) => item.sidecarMarker === "*")).toBe(true);
  });
});

describe("filterMigrationCatalog", () => {
  it("ranks exact method matches first and strips leading dashes or slashes", () => {
    const blockMatches = filterMigrationCatalog({ query: "getblock" });
    expect(blockMatches[0]?.id).toBe("legacy:getblock");

    const hookMatches = filterMigrationCatalog({ query: "walletnotify" });
    expect(hookMatches[0]?.id).toBe("integration:-walletnotify");

    const restMatches = filterMigrationCatalog({ query: "rest" });
    expect(restMatches[0]?.id).toBe("integration:/rest/");
  });

  it("filters by owner, status, sidecar compatibility, origin, and hazards", () => {
    const zainoEntries = filterMigrationCatalog({ owner: "zaino" });
    expect(zainoEntries).toHaveLength(5);
    expect(zainoEntries.every((item) => item.owner === "zaino")).toBe(true);

    const newRpcs = filterMigrationCatalog({ origin: "z3_new" });
    expect(newRpcs).toHaveLength(19);

    const poolRestricted = filterMigrationCatalog({
      sidecarCompat: "pool_restricted",
    });
    expect(poolRestricted).toHaveLength(3);

    const withHazards = filterMigrationCatalog({ hazardsOnly: true });
    expect(withHazards.length).toBeGreaterThan(0);
    expect(withHazards.every((item) => (item.hazards?.length ?? 0) > 0)).toBe(true);
  });
});

describe("scanMigrationSnippet", () => {
  it("detects legacy RPC calls, parameter hazards, ZMQ topics, hooks, and /rest/ paths", () => {
    const sample = [
      "# Check tip and broadcast payouts",
      'zcash-cli getblock "$HASH" true',
      'zcash-cli z_getbalance "$ADDR"',
      'zcash-cli z_sendmany "ANY_TADDR" \'[{"address":"u1abc","amount":0.5}]\' 1 0.0001',
      'zcash-cli z_shieldcoinbase "*" "u1abc"',
      "zmqpubhashblock=tcp://127.0.0.1:28332",
      "blocknotify=/usr/local/bin/on-tip.sh %s",
      "curl -s http://127.0.0.1:8232/rest/block/0000.json",
    ].join("\n");

    const findings = scanMigrationSnippet(sample);
    expect(findings.map((f) => [f.line, f.entry.id])).toEqual([
      [2, "legacy:getblock"],
      [3, "legacy:z_getbalance"],
      [4, "legacy:z_sendmany"],
      [5, "legacy:z_shieldcoinbase"],
      [6, "integration:zmqpubhashblock"],
      [7, "integration:-blocknotify"],
      [8, "integration:/rest/"],
    ]);

    expect(findings[0]?.triggeredHazards.map((h) => h.id)).toEqual([
      "getblock-boolean-verbosity",
    ]);
    expect(findings[1]?.triggeredHazards.map((h) => h.id)).toEqual([
      "z_getbalance-retired",
    ]);
    expect(findings[2]?.triggeredHazards.map((h) => h.id)).toEqual([
      "z_sendmany-explicit-fee",
      "z_sendmany-any-taddr",
    ]);
    expect(findings[3]?.triggeredHazards.map((h) => h.id)).toEqual([
      "z_shieldcoinbase-wildcard-star",
    ]);
  });

  it("ignores comment lines and bare English words like stop or help outside RPC calls", () => {
    const prose = [
      "# zcash-cli getblockchaininfo",
      "// z_getbalance old call",
      "echo 'Please stop and ask for help before you generate keys or ping peers'",
      "zcash-cli stop",
    ].join("\n");

    const findings = scanMigrationSnippet(prose);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.line).toBe(4);
    expect(findings[0]?.entry.id).toBe("legacy:stop");
  });
});
