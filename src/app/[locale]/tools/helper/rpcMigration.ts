// Lookup catalog and local snippet checker for migrating from zcashd to the Z3
// stack (Zebra consensus node, Zaino indexer, and Zallet wallet). Kept free of
// React and network calls so it can be unit tested directly.

export type RpcOrigin = "zcashd_legacy" | "zebra_new" | "zallet_new" | "integration";

export type RpcCategory =
  | "control"
  | "blockchain"
  | "address_index"
  | "mining"
  | "generating"
  | "network"
  | "rawtransactions"
  | "util"
  | "wallet"
  | "disclosure"
  | "hidden"
  | "pczt"
  | "zmq"
  | "rest"
  | "hooks";

export type RpcOwner = "zebra" | "zallet" | "zaino" | "none";

export type RpcStatus =
  | "Done"
  | "Partial"
  | "Stub"
  | "Replaced"
  | "Planned"
  | "Deferred"
  | "Undecided"
  | "Retired";

export type SidecarCompat =
  | "supported"
  | "pool_restricted"
  | "excluded"
  | "z3_only"
  | "not_applicable";

export type ParameterHazard = {
  id: string;
  severity: "error" | "warning" | "note";
  message: string;
  remediation: string;
};

export type RpcMigrationEntry = {
  id: string;
  method: string;
  origin: RpcOrigin;
  category: RpcCategory;
  owner: RpcOwner;
  status: RpcStatus;
  sinceVersion: string;
  /** Footnote marker from the zcashd-compat table: † (pool-restricted) or * (excluded). */
  sidecarMarker: "" | "†" | "*";
  sidecarCompat: SidecarCompat;
  summary: string;
  example: string;
  fieldNotes?: readonly string[];
  hazards?: readonly ParameterHazard[];
};

type EntryExtras = {
  origin?: RpcOrigin;
  sidecarCompat?: SidecarCompat;
  sinceVersion?: string;
  example?: string;
  fieldNotes?: readonly string[];
  hazards?: readonly ParameterHazard[];
};

const ORIGIN_ID_PREFIX: Record<RpcOrigin, string> = {
  zcashd_legacy: "legacy",
  zebra_new: "zebra",
  zallet_new: "zallet",
  integration: "integration",
};

function defaultSinceVersion(owner: RpcOwner, status: RpcStatus): string {
  if (owner === "zebra") {
    if (status === "Planned") return "Zebra (planned)";
    if (status === "Deferred") return "Zebra (deferred to v2 P2P)";
    return "Zebra 7.0+";
  }
  if (owner === "zallet") {
    if (status === "Planned") return "Zallet (planned)";
    if (status === "Undecided") return "Zallet (undecided)";
    return "Zallet 0.1.0+";
  }
  if (owner === "zaino") return "Zaino (ZIP-307 gRPC)";
  if (status === "Undecided") return "Z3 (undecided)";
  return "zcashd (retired)";
}

function defaultSidecarCompat(origin: RpcOrigin): SidecarCompat {
  if (origin === "zebra_new" || origin === "zallet_new") return "z3_only";
  if (origin === "integration") return "not_applicable";
  return "supported";
}

function defaultExample(
  method: string,
  origin: RpcOrigin,
  owner: RpcOwner,
  status: RpcStatus,
): string {
  if (owner === "zebra" && (status === "Done" || status === "Partial" || status === "Stub")) {
    return `curl -sS --user "__cookie__:<token>" -H "Content-Type: application/json" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"${method}","params":[]}' \\\n  http://127.0.0.1:8232`;
  }
  if (owner === "zallet" && (status === "Done" || status === "Partial")) {
    const header =
      origin === "zallet_new"
        ? "# Zallet JSON-RPC (:28232)"
        : "# Served by Zallet JSON-RPC (:28232)";
    return `${header}\nzallet rpc ${method}`;
  }
  if (owner === "zallet" && status === "Planned") {
    return "# Planned on Zallet (:28232)\n# Track release notes or bridge temporarily via zcashd-compat sidecar if supported.";
  }
  if (owner === "zallet" && status === "Undecided") {
    return "# Undecided on Zallet (:28232)\n# Track release notes or bridge temporarily via zcashd-compat sidecar if supported.";
  }
  if (owner === "zebra" && status === "Deferred") {
    return "# Deferred on Zebra (:8232) pending the v2 P2P protocol.";
  }
  if (owner === "zaino") {
    return [
      "# Retired on Zebra; query Zaino CompactTxStreamer gRPC (:8137) instead",
      "grpcurl -plaintext 127.0.0.1:8137 cash.z.wallet.sdk.rpc.CompactTxStreamer/GetLightdInfo",
      "grpcurl -plaintext 127.0.0.1:8137 cash.z.wallet.sdk.rpc.CompactTxStreamer/GetLatestBlock",
    ].join("\n");
  }
  return "";
}

function entry(
  method: string,
  category: RpcCategory,
  owner: RpcOwner,
  status: RpcStatus,
  summary: string,
  extras: EntryExtras = {},
): RpcMigrationEntry {
  const origin = extras.origin ?? "zcashd_legacy";
  const sidecarCompat = extras.sidecarCompat ?? defaultSidecarCompat(origin);
  const sidecarMarker =
    sidecarCompat === "pool_restricted" ? "†" : sidecarCompat === "excluded" ? "*" : "";
  return {
    id: `${ORIGIN_ID_PREFIX[origin]}:${method}`,
    method,
    origin,
    category,
    owner,
    status,
    sinceVersion: extras.sinceVersion ?? defaultSinceVersion(owner, status),
    sidecarMarker,
    sidecarCompat,
    summary,
    example: extras.example ?? defaultExample(method, origin, owner, status),
    ...(extras.fieldNotes ? { fieldNotes: extras.fieldNotes } : {}),
    ...(extras.hazards ? { hazards: extras.hazards } : {}),
  };
}

/**
 * 163 migration entries across the Z3 stack:
 * - 135 legacy zcashd JSON-RPC methods
 * - 5 new Zebra JSON-RPC methods
 * - 14 new Zallet JSON-RPC methods
 * - 9 ZMQ, HTTP REST, and notification hook settings
 */
export const RPC_MIGRATION_CATALOG: readonly RpcMigrationEntry[] = [
  entry("getexperimentalfeatures", "control", "none", "Retired", "Retired in Z3; zcashd experimental feature flags are out of scope for Zebra and Zallet.", { example: "# Retired in Z3 (zcashd EOL)\n# Out of scope for a validator node." }),
  entry("getinfo", "control", "zebra", "Partial", "Partially supported on Zebra (deprecated node summary); omits timeoffset and all wallet fields (Zallet does not expose getinfo).", { fieldNotes: ["No timeoffset field in Zebra response.","All wallet fields are zcashd-only placeholders/omitted in Zebra; Zallet does not implement getinfo."] }),
  entry("getmemoryinfo", "control", "none", "Retired", "Retired in Z3; internal allocator statistics are out of scope for the consensus validator RPC.", { example: "# Retired in Z3 (zcashd EOL)\n# Out of scope for a validator node." }),
  entry("help", "control", "zallet", "Done", "Implemented by Zallet for its own wallet RPCs; Zebra does not serve the legacy help RPC (use rpc.discover)."),
  entry("setlogfilter", "control", "zebra", "Replaced", "Replaced by Zebra's tracing HTTP /filter endpoint when compiled with the filter-reload feature.", { example: "# Replaced by Zebra tracing reload filter endpoint\ncurl -X POST http://127.0.0.1:3000/filter -d \"zebrad=info,zebra_rpc=debug\"" }),
  entry("stop", "control", "zebra", "Partial", "Regtest-only on Zebra and returns \"Zebra server stopping\" instead of \"Zcash server stopping\"; use OS signals in production.", { fieldNotes: ["Available on Regtest only in Zebra.","Returns \"Zebra server stopping\" instead of \"Zcash server stopping\"."] }),
  entry("getbestblockhash", "blockchain", "zebra", "Done", "Directly supported by Zebra JSON-RPC (:8232/:18232)."),
  entry("getblock", "blockchain", "zebra", "Partial", "Supported by Zebra JSON-RPC with numeric verbosity 0, 1, 2, or 3; rejects boolean verbosity and alters several header/tree fields.", { example: "# Note: pass numeric verbosity (0, 1, 2, or 3): Zebra rejects boolean true/false\ncurl -sS --user \"__cookie__:<token>\" -H \"Content-Type: application/json\" \\\n  -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getblock\",\"params\":[\"0\", 1]}' \\\n  http://127.0.0.1:8232", fieldNotes: ["verbosity must be numeric 0|1|2|3 (boolean true/false is rejected by Zebra).","Omits authdataroot, chainhistoryroot, chainwork, and anchor.","Adds nTx, nsmValueBalance, and trees.ironwood; verbosity=3 adds prevout and fee."], hazards: [{"id":"getblock-boolean-verbosity","severity":"error","message":"Zebra rejects boolean verbosity (true/false) on getblock.","remediation":"Pass numeric verbosity 0, 1, 2, or 3 instead of true/false."}] }),
  entry("getblockchaininfo", "blockchain", "zebra", "Partial", "Supported by Zebra JSON-RPC (:8232/:18232) with minor schema differences vs zcashd.", { fieldNotes: ["Omits softforks; several legacy fields are placeholders.","Adds nsmValueBalance, fdldf in valuePools, and shieldedPoolFreezes.","initial_block_download_complete is true from genesis on Regtest."] }),
  entry("getblockcount", "blockchain", "zebra", "Done", "Directly supported by Zebra JSON-RPC (:8232/:18232)."),
  entry("getblockdeltas", "blockchain", "zaino", "Retired", "Block-explorer delta index is retired in Zebra; migrate to Zaino gRPC/indexer queries."),
  entry("getblockhash", "blockchain", "zebra", "Done", "Directly supported by Zebra JSON-RPC (:8232/:18232)."),
  entry("getblockhashes", "blockchain", "zaino", "Retired", "Timestamp range block-hash index is retired in Zebra; migrate to Zaino gRPC indexer."),
  entry("getblockheader", "blockchain", "zebra", "Partial", "Supported by Zebra JSON-RPC; omits chainwork and adds blockcommitments.", { fieldNotes: ["Omits chainwork.","Adds blockcommitments field."] }),
  entry("getchaintips", "blockchain", "zebra", "Planned", "Planned in Zebra; not yet exposed over JSON-RPC.", { example: "# Planned on Zebra (:8232)\n# Track release notes or bridge temporarily via zcashd-compat sidecar if supported." }),
  entry("getdifficulty", "blockchain", "zebra", "Partial", "Supported by Zebra JSON-RPC using high-128-bit target math; errors on an empty chain instead of returning 1.0.", { fieldNotes: ["Computed from high 128 bits of expanded target.","Returns an error on an empty chain instead of 1.0."] }),
  entry("getmempoolinfo", "blockchain", "zebra", "Partial", "Supported by Zebra JSON-RPC; Regtest response key is snake_case fully_notified instead of camelCase fullyNotified.", { fieldNotes: ["Regtest key is spelled fully_notified (snake_case) instead of fullyNotified."] }),
  entry("getrawmempool", "blockchain", "zebra", "Done", "Directly supported by Zebra JSON-RPC (:8232/:18232)."),
  entry("getspentinfo", "blockchain", "zebra", "Planned", "Planned in Zebra using the optional indexer build feature; use Zaino gRPC for outpoint spend lookups today.", { example: "# Planned on Zebra (:8232)\n# Will use the spending-transaction index from Zebra's `indexer` build feature." }),
  entry("gettxout", "blockchain", "zebra", "Done", "Directly supported by Zebra JSON-RPC (:8232/:18232)."),
  entry("gettxoutproof", "blockchain", "zebra", "Planned", "Planned in Zebra; Merkle block proof generation is not yet exposed over JSON-RPC.", { example: "# Planned on Zebra (:8232); Merkle proof RPCs are not yet implemented." }),
  entry("gettxoutsetinfo", "blockchain", "zaino", "Retired", "UTXO set summary RPC is retired in Zebra; query Zaino indexer gRPC or Zebra chain state."),
  entry("verifychain", "blockchain", "none", "Retired", "Retired in Z3; Zebra continuously validates chain state without an on-demand verifychain RPC.", { example: "# Retired in Z3 (zcashd EOL)\n# Out of scope for a validator node." }),
  entry("verifytxoutproof", "blockchain", "zebra", "Planned", "Planned in Zebra; Merkle block proof verification is not yet exposed over JSON-RPC.", { example: "# Planned on Zebra (:8232); Merkle proof RPCs are not yet implemented." }),
  entry("z_getsubtreesbyindex", "blockchain", "zebra", "Done", "Directly supported by Zebra JSON-RPC (:8232/:18232)."),
  entry("z_gettreestate", "blockchain", "zebra", "Partial", "Supported by Zebra JSON-RPC; each pool reports finalState only, omits empty sprout, and adds ironwood.", { fieldNotes: ["Each pool reports finalState only (no finalRoot or skipHash).","Omits sprout key when Sprout pool is empty.","Adds ironwood tree state."] }),
  entry("getaddressbalance", "address_index", "zebra", "Done", "Supported by Zebra JSON-RPC with superset PQ string support and optional chainInfo object.", { fieldNotes: ["Accepts post-quantum (PQ) address lookup strings.","Accepts optional chainInfo object to return tip hash and height."] }),
  entry("getaddressdeltas", "address_index", "zaino", "Retired", "Retired in Zebra; migrate transparent address delta history queries to Zaino gRPC CompactTxStreamer (:8137)."),
  entry("getaddressmempool", "address_index", "zaino", "Retired", "Retired in Zebra; migrate mempool address tracking to Zaino gRPC or Zebra indexer MempoolChange stream."),
  entry("getaddresstxids", "address_index", "zebra", "Done", "Supported by Zebra JSON-RPC with superset PQ string support and optional chainInfo object.", { fieldNotes: ["Accepts post-quantum (PQ) address lookup strings.","Accepts optional chainInfo object to return tip hash and height."] }),
  entry("getaddressutxos", "address_index", "zebra", "Done", "Supported by Zebra JSON-RPC with superset PQ string support.", { fieldNotes: ["Accepts post-quantum (PQ) address lookup strings."] }),
  entry("getblocksubsidy", "mining", "zebra", "Done", "Directly supported by Zebra JSON-RPC; includes FDLDF contributions in lockboxstreams while active."),
  entry("getblocktemplate", "mining", "zebra", "Done", "Supported directly by Zebra JSON-RPC (adds maxtime, submitold); excluded from zcashd-compat sidecar (-32601).", { sidecarCompat: "excluded", fieldNotes: ["Superset: adds maxtime and submitold fields.","Excluded from zcashd-compat sidecar (-32601 Method not found); call Zebra directly."] }),
  entry("getlocalsolps", "mining", "none", "Retired", "Retired in Z3; built-in CPU mining statistics are out of scope for Zebra.", { example: "# Retired in Z3 (zcashd EOL)\n# Out of scope for a validator node." }),
  entry("getmininginfo", "mining", "zebra", "Partial", "Partially supported by Zebra; omits difficulty, errors, errorstimestamp, genproclimit, localsolps, pooledtx, and generate.", { fieldNotes: ["Omits difficulty, errors, errorstimestamp, genproclimit, localsolps, pooledtx, and generate."] }),
  entry("getnetworkhashps", "mining", "zebra", "Done", "Supported by Zebra JSON-RPC as a deprecated alias for getnetworksolps."),
  entry("getnetworksolps", "mining", "zebra", "Done", "Directly supported by Zebra JSON-RPC (:8232/:18232)."),
  entry("prioritisetransaction", "mining", "zebra", "Planned", "Planned in Zebra; transaction fee priority override is not yet implemented.", { example: "# Planned on Zebra (:8232); fee priority override is not yet implemented." }),
  entry("submitblock", "mining", "zebra", "Partial", "Supported directly by Zebra (returns null, duplicate, or rejected only); excluded from zcashd-compat sidecar (-32601).", { sidecarCompat: "excluded", fieldNotes: ["Returns only null, \"duplicate\", or \"rejected\" (omits granular BIP-22 reject strings).","Excluded from zcashd-compat sidecar (-32601 Method not found); call Zebra directly."] }),
  entry("generate", "generating", "zebra", "Done", "Regtest-only block generation on Zebra; excluded from zcashd-compat sidecar (-32601); see also generatetoaddress.", { sidecarCompat: "excluded" }),
  entry("getgenerate", "generating", "none", "Retired", "Retired in Z3 and excluded from zcashd-compat sidecar; CPU miner is removed.", { sidecarCompat: "excluded", example: "# Retired in Z3 (zcashd EOL)\n# Controls zcashd's built-in CPU miner. Mine with `getblocktemplate` and `submitblock`." }),
  entry("setgenerate", "generating", "none", "Retired", "Retired in Z3 and excluded from zcashd-compat sidecar; CPU miner is removed.", { sidecarCompat: "excluded", example: "# Retired in Z3 (zcashd EOL)\n# Controls zcashd's built-in CPU miner. Mine with `getblocktemplate` and `submitblock`." }),
  entry("addnode", "network", "zebra", "Partial", "Regtest-only on Zebra and supports only the \"add\" command; excluded from zcashd-compat sidecar (-32601).", { sidecarCompat: "excluded", fieldNotes: ["Available on Regtest only in Zebra.","Supports only the \"add\" command.","Excluded from zcashd-compat sidecar (-32601 Method not found)."] }),
  entry("clearbanned", "network", "zebra", "Deferred", "Deferred to Zebra v2 P2P protocol refactor."),
  entry("disconnectnode", "network", "zebra", "Deferred", "Deferred to Zebra v2 P2P protocol refactor."),
  entry("getaddednodeinfo", "network", "zebra", "Deferred", "Deferred to Zebra v2 P2P protocol refactor."),
  entry("getconnectioncount", "network", "zebra", "Replaced", "Replaced by the connections field in getnetworkinfo or getinfo.", { example: "# Read .result.connections from Zebra getnetworkinfo (:8232)\ncurl -sS --user \"__cookie__:<token>\" -H \"Content-Type: application/json\" \\\n  -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getnetworkinfo\",\"params\":[]}' http://127.0.0.1:8232" }),
  entry("getdeprecationinfo", "network", "zebra", "Partial", "Partially supported by Zebra; returns only end_of_service and omits version, subversion, and feature lists.", { fieldNotes: ["Returns only end_of_service; omits version, subversion, deprecated_features, and disabled_features."] }),
  entry("getnettotals", "network", "zebra", "Deferred", "Deferred to Zebra v2 P2P protocol refactor."),
  entry("getnetworkinfo", "network", "zebra", "Partial", "Supported by Zebra JSON-RPC; omits warningstimestamp and returns empty localaddresses and warnings arrays.", { fieldNotes: ["Omits warningstimestamp.","localaddresses and warnings arrays are returned empty."] }),
  entry("getpeerinfo", "network", "zebra", "Partial", "Supported by Zebra JSON-RPC; returns 10 of 24 zcashd per-peer fields and adds connection_state.", { fieldNotes: ["Returns 10 of 24 zcashd per-peer fields.","Adds connection_state field."] }),
  entry("listbanned", "network", "zebra", "Deferred", "Deferred to Zebra v2 P2P protocol refactor."),
  entry("ping", "network", "zebra", "Stub", "Intentional no-op stub on Zebra; Zebra automatically pings connected peers roughly once per minute."),
  entry("setban", "network", "zebra", "Deferred", "Deferred to Zebra v2 P2P protocol refactor."),
  entry("createrawtransaction", "rawtransactions", "zallet", "Replaced", "Replaced by Zallet PCZT workflow (pczt_create, pczt_prove, pczt_sign, pczt_extract).", { example: "# Replaced by Zallet PCZT pipeline (:28232)\nzallet rpc pczt_create '[{\"address\":\"u1...\",\"amount\":\"0.1\"}]' 1 \"FullPrivacy\"\nzallet rpc pczt_prove \"<pczt_hex>\"\nzallet rpc pczt_sign \"<pczt_hex>\"\nzallet rpc pczt_extract \"<pczt_hex>\"" }),
  entry("decoderawtransaction", "rawtransactions", "zallet", "Done", "Implemented in Zallet (not Zebra); route decoderawtransaction calls to Zallet (:28232)."),
  entry("decodescript", "rawtransactions", "zallet", "Done", "Implemented in Zallet; route decodescript calls to Zallet (:28232)."),
  entry("fundrawtransaction", "rawtransactions", "zallet", "Replaced", "Replaced by Zallet PCZT creation/funding pipeline (pczt_create).", { example: "# Replaced by Zallet PCZT pipeline (:28232)\nzallet rpc pczt_create '[{\"address\":\"u1...\",\"amount\":\"0.1\"}]' 1 \"FullPrivacy\"\nzallet rpc pczt_prove \"<pczt_hex>\"\nzallet rpc pczt_sign \"<pczt_hex>\"\nzallet rpc pczt_extract \"<pczt_hex>\"" }),
  entry("getrawtransaction", "rawtransactions", "zebra", "Partial", "Supported by Zebra (and Zallet with blockhash=null); omits valueSat and -spentindex fields and adds V7/ironwood fields.", { example: "# Note: numeric verbose=1; vout omits valueSat & spentIndex fields\ncurl -sS --user \"__cookie__:<token>\" -H \"Content-Type: application/json\" \\\n  -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getrawtransaction\",\"params\":[\"<txid>\", 1]}' \\\n  http://127.0.0.1:8232", fieldNotes: ["vout omits valueSat; calculate zatoshis from value.","No -spentindex fields (spentTxId, spentIndex, spentHeight).","P2PK outputs have empty addresses array; adds ironwood, pqvin/pqvout, and V7 valuePoolDeltas.","Zallet also serves getrawtransaction but requires blockhash=null."], hazards: [{"id":"getrawtransaction-boolean-verbose","severity":"warning","message":"Use numeric verbose (0 or 1) and avoid reading omitted vout.valueSat or -spentindex fields.","remediation":"Pass numeric 0|1 verbosity and compute zatoshi values from vout.value."},{"id":"getrawtransaction-zallet-blockhash","severity":"warning","message":"Zallet getrawtransaction rejects non-null blockhash parameter.","remediation":"Omit blockhash or pass null when targeting Zallet."}] }),
  entry("sendrawtransaction", "rawtransactions", "zebra", "Partial", "Supported by Zebra JSON-RPC for broadcasting raw transactions; accepts and ignores allowhighfees.", { fieldNotes: ["Accepts and ignores allowhighfees (ZIP-317 fee rules enforced)."], hazards: [{"id":"sendrawtransaction-allowhighfees","severity":"note","message":"allowhighfees argument is accepted and ignored by Zebra.","remediation":"Omit allowhighfees and ensure transaction satisfies ZIP-317 fees."}] }),
  entry("signrawtransaction", "rawtransactions", "zallet", "Replaced", "Replaced by Zallet PCZT signing and extraction (pczt_sign, pczt_extract).", { example: "# Replaced by Zallet PCZT pipeline (:28232)\nzallet rpc pczt_create '[{\"address\":\"u1...\",\"amount\":\"0.1\"}]' 1 \"FullPrivacy\"\nzallet rpc pczt_prove \"<pczt_hex>\"\nzallet rpc pczt_sign \"<pczt_hex>\"\nzallet rpc pczt_extract \"<pczt_hex>\"" }),
  entry("createmultisig", "util", "zallet", "Planned", "Planned in Zallet; transparent P2SH multisig creation is not yet exposed over JSON-RPC."),
  entry("validateaddress", "util", "zebra", "Partial", "Supported by Zebra (and Zallet); omits scriptPubKey and adds isscript.", { fieldNotes: ["Omits scriptPubKey field.","Adds isscript boolean field."] }),
  entry("verifymessage", "util", "zallet", "Done", "Implemented in Zallet (not Zebra); route verifymessage calls to Zallet (:28232)."),
  entry("z_validateaddress", "util", "zebra", "Partial", "Supported by Zebra; emits address_type (no type), omits Sapling diversifier/Sprout keys, and sets ismine=false.", { fieldNotes: ["Emits address_type without deprecated type alias.","Omits Sapling diversifier/diversifiedtransmissionkey and Sprout payingkey/transmissionkey.","ismine is always false on Zebra (check Zallet listaddresses for ownership)."] }),
  entry("addmultisigaddress", "wallet", "zallet", "Planned", "Planned in Zallet (blocked on P2SH support in zcash_client_sqlite)."),
  entry("backupwallet", "wallet", "none", "Retired", "Retired as an RPC; wallet backups are handled via Zallet CLI.", { example: "# Retired in Z3 (zcashd EOL)\n# Not planned as a Zallet RPC; may become a Zallet CLI command." }),
  entry("dumpprivkey", "wallet", "none", "Retired", "Legacy key export RPC retired in Z3 and not planned by Zallet.", { example: "# Retired in Z3 (zcashd EOL)\n# Not planned by Zallet." }),
  entry("encryptwallet", "wallet", "zallet", "Replaced", "Replaced in Zallet; Zallet keystores are always encrypted via age identity.", { example: "# Retired in Z3 (zcashd EOL)\n# Key material is always encrypted from wallet setup; use `walletpassphrase`/`walletlock`." }),
  entry("getbalance", "wallet", "zallet", "Replaced", "Replaced by account-scoped Zallet RPCs z_getbalanceforaccount and z_getbalances.", { example: "# Replaced by account-scoped balance RPC on Zallet (:28232)\nzallet rpc z_listaccounts\nzallet rpc z_getbalanceforaccount \"<account_uuid>\" 1" }),
  entry("getnewaddress", "wallet", "zallet", "Replaced", "Replaced by Zallet account creation (z_getnewaccount) and z_getaddressforaccount.", { example: "# Replaced by ZIP-32 / ZIP-316 unified account derivation on Zallet (:28232)\nzallet rpc z_getnewaccount \"treasury-acct\"\nzallet rpc z_getaddressforaccount \"<account_uuid>\"" }),
  entry("getrawchangeaddress", "wallet", "none", "Retired", "Retired in Z3; Zallet derives internal change addresses automatically.", { example: "# Retired in Z3 (zcashd EOL)\n# Not needed: Zallet derives change addresses internally." }),
  entry("getreceivedbyaddress", "wallet", "zallet", "Planned", "Planned in Zallet; use z_listunspent or z_listtransactions for current receipts."),
  entry("gettransaction", "wallet", "zallet", "Replaced", "Replaced by Zallet z_viewtransaction.", { example: "# Replaced by shielded/transparent wallet view RPC on Zallet (:28232)\nzallet rpc z_viewtransaction \"<txid>\"" }),
  entry("getunconfirmedbalance", "wallet", "zallet", "Planned", "Planned in Zallet; query z_getbalanceforaccount / z_getbalances with minconf=0."),
  entry("getwalletinfo", "wallet", "zallet", "Partial", "Partially supported in Zallet; balance fields are unpopulated placeholders and seed fingerprints use zip32seedfp1 bech32m.", { fieldNotes: ["Balance fields are unpopulated placeholders (use z_getbalances / z_getbalanceforaccount).","Only unlocked_until, mnemonic_seedfp (when single seed), and mnemonic_seedfps are populated; remaining fields are placeholders."] }),
  entry("importaddress", "wallet", "zallet", "Replaced", "Replaced by Zallet `zallet import-address` CLI or `z_importaddress` RPC.", { example: "# Retired in Z3 (zcashd EOL)\n# Use the `zallet import-address` CLI command, or `z_importaddress`." }),
  entry("importprivkey", "wallet", "zallet", "Planned", "Planned in Zallet; transparent WIF import is not yet exposed via JSON-RPC."),
  entry("importpubkey", "wallet", "zallet", "Replaced", "Replaced by Zallet z_importaddress RPC.", { example: "# Retired in Z3 (zcashd EOL)\n# Use `z_importaddress`." }),
  entry("importwallet", "wallet", "zallet", "Replaced", "Replaced by per-key z_importkey or `zallet migrate-zcashd-wallet` CLI.", { example: "# Retired in Z3 (zcashd EOL)\n# Use `z_importkey` per key, or `zallet migrate-zcashd-wallet`." }),
  entry("keypoolrefill", "wallet", "none", "Retired", "Retired in Z3; Zallet uses HD ZIP-32 / ZIP-316 derivation with no pre-allocated keypool.", { example: "# Retired in Z3 (zcashd EOL)\n# Not needed: Zallet has no key pool." }),
  entry("listaddresses", "wallet", "zallet", "Done", "Implemented in Zallet with altered fields (derived_transparent, bech32m zip32seedfp1, legacy_address_index).", { fieldNotes: ["Altered schema: includes derived_transparent, bech32m zip32seedfp1 seedfp, and legacy_address_index."] }),
  entry("listaddressgroupings", "wallet", "none", "Retired", "Retired in Z3 and not planned by Zallet.", { example: "# Retired in Z3 (zcashd EOL)\n# Not planned by Zallet." }),
  entry("listlockunspent", "wallet", "zallet", "Planned", "Planned in Zallet with modified semantics."),
  entry("listreceivedbyaddress", "wallet", "zallet", "Planned", "Planned in Zallet."),
  entry("listsinceblock", "wallet", "zallet", "Planned", "Planned in Zallet."),
  entry("listtransactions", "wallet", "zallet", "Planned", "Planned in Zallet; available today as account-scoped z_listtransactions.", { example: "# Planned on Zallet (:28232)\n# Available today as the account-scoped `z_listtransactions`." }),
  entry("listunspent", "wallet", "zallet", "Replaced", "Subsumed by Zallet z_listunspent, which now returns both shielded notes and transparent UTXOs.", { example: "# Retired in Z3 (zcashd EOL)\n# Use `z_listunspent` instead." }),
  entry("lockunspent", "wallet", "zallet", "Planned", "Planned in Zallet with modified semantics."),
  entry("sendmany", "wallet", "zallet", "Replaced", "Replaced by Zallet z_sendmany or z_sendfromaccount.", { example: "# Replaced by z_sendfromaccount / z_sendmany on Zallet (:28232)\nzallet rpc z_sendfromaccount \"<account_uuid>\" '[{\"address\":\"u1...\",\"amount\":\"0.25\"}]' 1 null \"FullPrivacy\"" }),
  entry("sendtoaddress", "wallet", "zallet", "Replaced", "Replaced by Zallet z_sendfromaccount or z_sendmany.", { example: "# Replaced by z_sendfromaccount / z_sendmany on Zallet (:28232)\nzallet rpc z_sendfromaccount \"<account_uuid>\" '[{\"address\":\"u1...\",\"amount\":\"0.25\"}]' 1 null \"FullPrivacy\"" }),
  entry("settxfee", "wallet", "none", "Retired", "Retired in Z3; ZIP-317 fee calculation is always enforced by Zallet.", { example: "# Retired in Z3 (zcashd EOL)\n# Not needed: ZIP 317 fees are always used." }),
  entry("signmessage", "wallet", "zallet", "Done", "Implemented in Zallet (:28232)."),
  entry("walletconfirmbackup", "wallet", "zallet", "Replaced", "Replaced by `zallet confirm-backup` CLI command.", { example: "# Retired in Z3 (zcashd EOL)\n# Internal to zcashd; use the `zallet confirm-backup` command." }),
  entry("walletlock", "wallet", "zallet", "Done", "Moved to Zallet (:28232) to re-lock the age-encrypted keystore."),
  entry("walletpassphrase", "wallet", "zallet", "Done", "Moved to Zallet (:28232) to unlock the age-encrypted keystore."),
  entry("walletpassphrasechange", "wallet", "zallet", "Undecided", "Undecided in Zallet; age keystore identity management currently uses CLI tooling."),
  entry("z_converttex", "wallet", "zebra", "Done", "Implemented in both Zebra (:8232) and Zallet (:28232)."),
  entry("z_exportkey", "wallet", "zallet", "Done", "Moved to Zallet (:28232); supports Sapling extended spending keys only (Sprout retired)."),
  entry("z_exportviewingkey", "wallet", "zallet", "Done", "Moved to Zallet (:28232); accepts Unified Addresses, adds optional ivk boolean, and rejects Sprout.", { fieldNotes: ["Accepts Unified Addresses and optional ivk boolean (returns uivk...).","Rejects legacy Sprout addresses."] }),
  entry("z_exportwallet", "wallet", "zallet", "Planned", "Planned as ZeWIF export (likely via Zallet CLI).", { example: "# Planned on Zallet (:28232)\n# Planned as a ZeWIF export, likely a CLI command." }),
  entry("z_getaddressforaccount", "wallet", "zallet", "Done", "Moved to Zallet (:28232); accepts account UUID and returns account_uuid with time-based diversifier when no taddr.", { fieldNotes: ["Accepts account UUID string in addition to numeric index and returns account_uuid.","Uses time-based diversifier when transparent receiver is omitted."] }),
  entry("z_getbalance", "wallet", "zallet", "Replaced", "Removed in Zallet. Replace single-address z_getbalance calls with account-based z_getbalanceforaccount (or z_getbalances).", { example: "# Served by Zallet JSON-RPC (:28232)\nzallet rpc z_getbalanceforaccount \"<account_uuid>\" 1", hazards: [{"id":"z_getbalance-retired","severity":"error","message":"z_getbalance is removed in Zallet; imported keys/addresses belong to accounts.","remediation":"Migrate to z_getbalanceforaccount or z_getbalances."}] }),
  entry("z_getbalanceforaccount", "wallet", "zallet", "Done", "Account-based shielded + transparent balance query in Zallet (:28232)."),
  entry("z_getbalanceforviewingkey", "wallet", "zallet", "Replaced", "Replaced by z_getbalanceforaccount in Zallet (imported viewing keys are assigned an account UUID).", { example: "# Replaced by account-scoped balance RPC on Zallet (:28232)\nzallet rpc z_listaccounts\nzallet rpc z_getbalanceforaccount \"<account_uuid>\" 1" }),
  entry("z_getmigrationstatus", "wallet", "none", "Retired", "Retired in Z3; Sprout-to-Sapling automatic migration is retired.", { example: "# Retired in Z3 (zcashd EOL)\n# Sprout migration; Zallet does not support Sprout. May be revisited for a future pool migration." }),
  entry("z_getnewaccount", "wallet", "zallet", "Done", "Moved to Zallet (:28232); requires account_name parameter and accepts optional seedfp.", { fieldNotes: ["Requires account_name string parameter and accepts optional bech32m seedfp."] }),
  entry("z_getnewaddress", "wallet", "zallet", "Replaced", "Replaced by Zallet z_getnewaccount + z_getaddressforaccount.", { example: "# Replaced by ZIP-32 / ZIP-316 unified account derivation on Zallet (:28232)\nzallet rpc z_getnewaccount \"treasury-acct\"\nzallet rpc z_getaddressforaccount \"<account_uuid>\"" }),
  entry("z_getnotescount", "wallet", "zallet", "Done", "Moved to Zallet (:28232)."),
  entry("z_getoperationresult", "wallet", "zallet", "Done", "Moved to Zallet (:28232)."),
  entry("z_getoperationstatus", "wallet", "zallet", "Done", "Moved to Zallet (:28232)."),
  entry("z_gettotalbalance", "wallet", "zallet", "Done", "Supported in Zallet (:28232) but deprecated; include_watchonly=false is not honored yet (prefer z_getbalanceforaccount).", { fieldNotes: ["Deprecated in Zallet; include_watchonly=false is not honored yet; prefer z_getbalanceforaccount."], hazards: [{"id":"z_gettotalbalance-watchonly","severity":"warning","message":"include_watchonly=false is not honored in Zallet z_gettotalbalance.","remediation":"Migrate to z_getbalanceforaccount or z_getbalances."}] }),
  entry("z_importkey", "wallet", "zallet", "Done", "Moved to Zallet (:28232); supports Sapling extended spending keys only.", { fieldNotes: ["Accepts Sapling extended spending keys only (Sprout keys rejected)."] }),
  entry("z_importviewingkey", "wallet", "zallet", "Done", "Moved to Zallet (:28232); supports Sapling extended full viewing keys only.", { fieldNotes: ["Accepts Sapling extended full viewing keys only."] }),
  entry("z_importwallet", "wallet", "zallet", "Replaced", "Replaced by per-key z_importkey or `zallet migrate-zcashd-wallet` CLI.", { example: "# Retired in Z3 (zcashd EOL)\n# Use `z_importkey` per key, or `zallet migrate-zcashd-wallet`." }),
  entry("z_listaccounts", "wallet", "zallet", "Done", "Moved to Zallet (:28232) with updated account fields (include_addresses, account_uuid, name, seedfp, legacy_address_index).", { fieldNotes: ["Altered schema: includes account_uuid, name, seedfp, legacy_address_index, and optional include_addresses."] }),
  entry("z_listaddresses", "wallet", "zallet", "Replaced", "Replaced by Zallet listaddresses RPC.", { example: "# Retired in Z3 (zcashd EOL)\n# Use `listaddresses` instead." }),
  entry("z_listoperationids", "wallet", "zallet", "Done", "Moved to Zallet (:28232)."),
  entry("z_listreceivedbyaddress", "wallet", "zallet", "Planned", "Planned in Zallet; use z_listtransactions or z_listunspent today."),
  entry("z_listunifiedreceivers", "wallet", "zebra", "Done", "Implemented in both Zebra (:8232) and Zallet (:28232)."),
  entry("z_listunspent", "wallet", "zallet", "Done", "Moved to Zallet (:28232) with renamed fields and transparent UTXOs included.", { fieldNotes: ["Field renames: amount -> value (+valueZat), account -> account_uuid, spendable -> is_watch_only.","Removes change field; adds walletInternal.","Now includes transparent UTXOs with pool=\"transparent\"."] }),
  entry("z_mergetoaddress", "wallet", "zallet", "Planned", "Planned in Zallet; zcashd-compat sidecar restricts Ironwood always and Orchard from NU6.3 onward.", { sidecarCompat: "pool_restricted", hazards: [{"id":"z_mergetoaddress-wildcard","severity":"warning","message":"ANY_TADDR / ANY_SPROUT selectors are retired or pool-restricted in Z3.","remediation":"Select explicit addresses or migrate to z_sendfromaccount."}] }),
  entry("z_sendmany", "wallet", "zallet", "Done", "Moved to Zallet (:28232); requires fee=null (ZIP-317), supports broadcast flag, and zcashd-compat sidecar restricts Ironwood/NU6.3+ Orchard.", { sidecarCompat: "pool_restricted", fieldNotes: ["Requires explicit fee=null (ZIP-317 enforced).","Operation result returns txids[] and broadcast flag.","ANY_TADDR requires features.legacy_pool_seed_fingerprint and AllowLinkingAccountAddresses/NoPrivacy.","Sidecar (†) rejects Ironwood always and Orchard from NU6.3 onward (-8 RPC_INVALID_PARAMETER)."], hazards: [{"id":"z_sendmany-explicit-fee","severity":"error","message":"Zallet rejects non-null explicit numeric fee on z_sendmany (ZIP-317 fees are mandatory).","remediation":"Pass null as the 4th fee parameter (or use z_sendfromaccount)."},{"id":"z_sendmany-any-taddr","severity":"warning","message":"z_sendmany with \"ANY_TADDR\" requires features.legacy_pool_seed_fingerprint in zallet.toml and compatible privacy policy.","remediation":"Configure legacy_pool_seed_fingerprint or send from an explicit account UUID via z_sendfromaccount."},{"id":"z_sendmany-sidecar-pool","severity":"warning","message":"zcashd-compat sidecar rejects Ironwood always and Orchard from NU6.3 onward.","remediation":"Target Zallet (:28232) directly rather than the zcashd-compat sidecar."}] }),
  entry("z_setmigration", "wallet", "none", "Retired", "Retired in Z3; Sprout migration is no longer supported.", { example: "# Retired in Z3 (zcashd EOL)\n# Sprout migration; Zallet does not support Sprout. May be revisited for a future pool migration." }),
  entry("z_shieldcoinbase", "wallet", "zallet", "Done", "Moved to Zallet (:28232); rejects \"*\" wildcard fromaddress, requires fee=null, and sidecar restricts Ironwood/NU6.3+ Orchard.", { sidecarCompat: "pool_restricted", fieldNotes: ["Rejects \"*\" wildcard fromaddress (InvalidParameter); requires explicit t-addr or account UUID.","Requires fee=null and valid privacy_policy.","Sidecar (†) rejects Ironwood always and Orchard from NU6.3 onward."], hazards: [{"id":"z_shieldcoinbase-wildcard-star","severity":"error","message":"Wildcard \"*\" fromaddress is rejected by Zallet on z_shieldcoinbase (InvalidParameter).","remediation":"Specify an explicit transparent address or account UUID instead of '*'."},{"id":"z_shieldcoinbase-explicit-fee","severity":"error","message":"Zallet requires fee=null on z_shieldcoinbase (ZIP-317 enforced).","remediation":"Pass null (or omit) for the fee parameter."}] }),
  entry("z_viewtransaction", "wallet", "zallet", "Done", "Moved to Zallet (:28232) with enriched status, confirmations, blockhash, accounts, transparent I/O, and walletInternal fields.", { fieldNotes: ["Adds status, confirmations, blockhash, accounts, transparent I/O (tIn, tOutPrev, tOut), and walletInternal."] }),
  entry("zcbenchmark", "wallet", "none", "Retired", "Retired in Z3; internal zcashd benchmarking RPC is out of scope.", { example: "# Retired in Z3 (zcashd EOL)\n# Out of scope for a validator node." }),
  entry("zcsamplejoinsplit", "wallet", "none", "Retired", "Retired in Z3; Sprout JoinSplit test RPC is removed.", { example: "# Retired in Z3 (zcashd EOL)\n# Sprout-only." }),
  entry("z_getpaymentdisclosure", "disclosure", "none", "Retired", "Retired in Z3; Sprout-only payment disclosure is removed.", { example: "# Retired in Z3 (zcashd EOL)\n# Sprout-only, like `z_validatepaymentdisclosure`." }),
  entry("z_validatepaymentdisclosure", "disclosure", "none", "Retired", "Retired in Z3; Sprout-only payment disclosure verification is removed.", { example: "# Retired in Z3 (zcashd EOL)\n# Sprout-only." }),
  entry("dumpwallet", "hidden", "none", "Retired", "Removed in zcashd 6.x / retired in Z3; Zallet plans ZeWIF export via z_exportwallet / CLI.", { example: "# Retired in Z3 (zcashd EOL)\n# Already removed from zcashd. Zallet plans a ZeWIF export (`z_exportwallet`) instead." }),
  entry("invalidateblock", "hidden", "zebra", "Done", "Directly supported by Zebra JSON-RPC (Regtest / testing)."),
  entry("reconsiderblock", "hidden", "zebra", "Partial", "Supported by Zebra JSON-RPC; returns an array of reconsidered block hashes instead of null.", { fieldNotes: ["Returns array of reconsidered block hashes instead of null."] }),
  entry("resendwallettransactions", "hidden", "zallet", "Undecided", "Undecided in Zallet; re-broadcast raw transactions via Zebra sendrawtransaction if needed."),
  entry("setmocktime", "hidden", "none", "Retired", "Retired in Z3; test-only mock clock RPC is out of scope.", { example: "# Retired in Z3 (zcashd EOL)\n# Test-only; out of scope for a validator node." }),
  entry("getbestblockheightandhash", "blockchain", "zebra", "Done", "New Zebra-only RPC returning atomic tip height and hash together to prevent torn reads.", { origin: "zebra_new" }),
  entry("getstandardfee", "blockchain", "zebra", "Done", "New Zebra-only RPC returning recommended ZIP-317 fee per logical action ({standard_fee, version}).", { origin: "zebra_new" }),
  entry("generatetoaddress", "generating", "zebra", "Done", "New Zebra-only Regtest RPC that mines blocks paying the coinbase to a specified address.", { origin: "zebra_new" }),
  entry("preciousblock", "blockchain", "zebra", "Done", "New Zebra-only RPC marking a non-finalized equal-work chain tip as preferred.", { origin: "zebra_new" }),
  entry("rpc.discover", "control", "zebra", "Done", "New Zebra OpenRPC schema discovery endpoint.", { origin: "zebra_new" }),
  entry("getwalletstatus", "control", "zallet", "Done", "New Zallet read-only status RPC returning sync height, readiness, and wallet state.", { origin: "zallet_new" }),
  entry("pczt_create", "pczt", "zallet", "Done", "New Zallet RPC creating an unproven/unsigned Partially Constructed Zcash Transaction (PCZT).", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc pczt_create '[{\"address\":\"u1...\",\"amount\":\"0.1\"}]' 1 \"FullPrivacy\"" }),
  entry("pczt_prove", "pczt", "zallet", "Done", "New Zallet RPC adding Sapling/Orchard/Ironwood zero-knowledge proofs to a PCZT.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc pczt_prove \"<pczt_hex>\"" }),
  entry("pczt_sign", "pczt", "zallet", "Done", "New Zallet RPC signing PCZT inputs with explicit privacy policy acknowledgement.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc pczt_sign \"<pczt_hex>\"" }),
  entry("pczt_combine", "pczt", "zallet", "Done", "New Zallet RPC merging multi-party PCZT proofs and signatures.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc pczt_combine '[\"<pczt_hex_a>\",\"<pczt_hex_b>\"]'" }),
  entry("pczt_inspect", "pczt", "zallet", "Done", "New Zallet RPC inspecting PCZT inputs, outputs, fee, and privacy policy before signing.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc pczt_inspect \"<pczt_hex>\"" }),
  entry("pczt_extract", "pczt", "zallet", "Done", "New Zallet RPC finalizing and extracting raw transaction hex from a completed PCZT.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc pczt_extract \"<pczt_hex>\"" }),
  entry("z_getaccount", "wallet", "zallet", "Done", "New Zallet RPC returning details for a single account by account_uuid.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc z_getaccount \"<account_uuid>\"" }),
  entry("z_getbalances", "wallet", "zallet", "Done", "New Zallet RPC returning balances across all independent spending authorities.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc z_getbalances 1" }),
  entry("z_importaddress", "wallet", "zallet", "Done", "New Zallet RPC importing a transparent P2PKH pubkey or P2SH redeem script into an account UUID.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc z_importaddress \"<account_uuid>\" \"<pubkey_or_script_hex>\"" }),
  entry("z_listtransactions", "wallet", "zallet", "Done", "New Zallet account-scoped transaction listing RPC.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc z_listtransactions \"<account_uuid>\"" }),
  entry("z_recoveraccounts", "wallet", "zallet", "Done", "New Zallet RPC re-creating accounts from existing seeds (name, seedfp, zip32_account_index, birthday_height).", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc z_recoveraccounts \"<seedfp>\" '[{\"name\":\"main\",\"account_index\":0}]'" }),
  entry("z_sendfromaccount", "wallet", "zallet", "Done", "New Zallet synchronous send RPC isolated to an account UUID with explicit fund_source and privacy_policy.", { origin: "zallet_new", example: "# Zallet JSON-RPC (:28232)\nzallet rpc z_sendfromaccount \"<account_uuid>\" '[{\"address\":\"u1...\",\"amount\":\"0.5\"}]' 1 null \"FullPrivacy\"" }),
  entry("rpc.discover", "control", "zallet", "Done", "New Zallet OpenRPC schema discovery endpoint.", { origin: "zallet_new" }),
  entry("zmqpubhashblock", "zmq", "zebra", "Replaced", "Zebra does not implement ZeroMQ; replace zmqpubhashblock with Zebra indexer ChainTipChange gRPC stream or [notify] block_notify_command.", { origin: "integration", example: "# zebrad.toml: replace ZMQ topic zmqpubhashblock with Zebra indexer gRPC stream\n[rpc]\nindexer_listen_addr = \"127.0.0.1:8234\" # ChainTipChange / MempoolChange" }),
  entry("zmqpubrawblock", "zmq", "zebra", "Replaced", "Zebra does not implement ZeroMQ; replace zmqpubrawblock with Zebra indexer NonFinalizedStateChange stream + getblock(verbosity=0).", { origin: "integration", example: "# zebrad.toml: replace ZMQ topic zmqpubrawblock with Zebra indexer gRPC stream\n[rpc]\nindexer_listen_addr = \"127.0.0.1:8234\" # ChainTipChange / MempoolChange" }),
  entry("zmqpubhashtx", "zmq", "zebra", "Replaced", "Zebra does not implement ZeroMQ; replace zmqpubhashtx with Zebra indexer MempoolChange stream.", { origin: "integration", example: "# zebrad.toml: replace ZMQ topic zmqpubhashtx with Zebra indexer gRPC stream\n[rpc]\nindexer_listen_addr = \"127.0.0.1:8234\" # ChainTipChange / MempoolChange" }),
  entry("zmqpubrawtx", "zmq", "zebra", "Replaced", "Zebra does not implement ZeroMQ; replace zmqpubrawtx with Zebra indexer MempoolChange stream + getrawtransaction.", { origin: "integration", example: "# zebrad.toml: replace ZMQ topic zmqpubrawtx with Zebra indexer gRPC stream\n[rpc]\nindexer_listen_addr = \"127.0.0.1:8234\" # ChainTipChange / MempoolChange" }),
  entry("/rest/", "rest", "none", "Undecided", "Legacy zcashd HTTP REST interface (/rest/block/*, /rest/tx/*, -rest) is not supported in Zebra.", { origin: "integration", example: "# Legacy HTTP /rest/* is unsupported in Zebra. Use JSON-RPC (:8232):\ncurl -sS --user \"__cookie__:<token>\" -H \"Content-Type: application/json\" \\\n  -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getblock\",\"params\":[\"<hash>\", 1]}' http://127.0.0.1:8232" }),
  entry("-blocknotify", "hooks", "zebra", "Done", "Supported in zebrad.toml under [notify] block_notify_command (%s = new tip hash; runs only near network tip).", { origin: "integration", example: "# zebrad.toml\n[notify]\nblock_notify_command = \"/usr/local/bin/on-new-tip.sh %s\"" }),
  entry("-walletnotify", "hooks", "zallet", "Done", "Moved to zallet.toml under [external] notify (%s = txid; converted by `zallet migrate-zcash-conf`).", { origin: "integration", example: "# zallet.toml\n[external]\nnotify = \"/usr/local/bin/on-wallet-tx.sh %s\"" }),
  entry("-txexpirynotify", "hooks", "none", "Undecided", "No direct hook in Zebra or Zallet; MempoolChange reports invalidated transactions without distinguishing expiry.", { origin: "integration", example: "# No hook. The indexer `MempoolChange` stream reports expired transactions as invalidated, without distinguishing expiry from other removals." }),
  entry("-alertnotify", "hooks", "none", "Retired", "Retired in Z3; legacy Zcash P2P alert system was decommissioned.", { origin: "integration", example: "# The Zcash alert system is retired; `zcashd` no longer sends alerts." }),
];

export type MigrationFilterOptions = {
  query?: string;
  owner?: "all" | RpcOwner;
  status?: "all" | RpcStatus;
  sidecarCompat?: "all" | SidecarCompat;
  origin?: "all" | RpcOrigin | "z3_new";
  hazardsOnly?: boolean;
};

function normalizeMethodKey(value: string): string {
  return value.toLowerCase().replace(/^[-/]+|\/+$/g, "");
}

function scoreQueryMatch(item: RpcMigrationEntry, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 1;
  const methodLower = item.method.toLowerCase();
  const qNorm = normalizeMethodKey(q);
  const methodNorm = normalizeMethodKey(methodLower);

  if (methodLower === q || (qNorm.length > 0 && methodNorm === qNorm)) return 100;
  if (methodLower.startsWith(q) || (qNorm.length > 0 && methodNorm.startsWith(qNorm))) return 80;
  if (methodLower.replace(/^z_/, "").startsWith(q)) return 70;
  if (methodLower.includes(q)) return 50;
  if (item.category.toLowerCase().includes(q)) return 30;
  if (item.summary.toLowerCase().includes(q)) return 20;
  if (item.fieldNotes?.some((n) => n.toLowerCase().includes(q))) return 15;
  if (item.hazards?.some((h) => h.message.toLowerCase().includes(q))) return 15;
  if (item.example.toLowerCase().includes(q)) return 10;
  return 0;
}

export function filterMigrationCatalog(
  options: MigrationFilterOptions = {},
  catalog: readonly RpcMigrationEntry[] = RPC_MIGRATION_CATALOG,
): RpcMigrationEntry[] {
  const {
    query = "",
    owner = "all",
    status = "all",
    sidecarCompat = "all",
    origin = "all",
    hazardsOnly = false,
  } = options;
  const hasQuery = query.trim().length > 0;
  const scored: { item: RpcMigrationEntry; score: number }[] = [];

  for (const item of catalog) {
    if (owner !== "all" && item.owner !== owner) continue;
    if (status !== "all" && item.status !== status) continue;
    if (sidecarCompat !== "all" && item.sidecarCompat !== sidecarCompat) continue;
    if (origin === "z3_new") {
      if (item.origin !== "zebra_new" && item.origin !== "zallet_new") continue;
    } else if (origin !== "all" && item.origin !== origin) {
      continue;
    }
    if (hazardsOnly && (!item.hazards || item.hazards.length === 0)) continue;

    const score = scoreQueryMatch(item, query);
    if (score > 0) scored.push({ item, score });
  }

  if (hasQuery) {
    scored.sort((a, b) => b.score - a.score || a.item.method.localeCompare(b.item.method));
  }
  return scored.map((s) => s.item);
}

export type SnippetFinding = {
  line: number;
  snippet: string;
  entry: RpcMigrationEntry;
  triggeredHazards: readonly ParameterHazard[];
};

const AMBIGUOUS_METHODS = new Set(["stop", "help", "ping", "generate"]);

const SCAN_ENTRIES: readonly RpcMigrationEntry[] = RPC_MIGRATION_CATALOG.filter(
  (item) => item.origin === "zcashd_legacy" || item.origin === "integration",
);

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripInlineComment(line: string): string {
  return line
    .replace(/(?<=\s)#.*$/, "")
    .replace(/(?<=\s)\/\/.*$/, "");
}

function matchesEntryOnLine(item: RpcMigrationEntry, codeLine: string): boolean {
  if (item.method === "/rest/") {
    return (
      /\/rest\/[a-z0-9/_.-]*/i.test(codeLine) ||
      /^\s*rest\s*=\s*(?:1|true)\b/i.test(codeLine) ||
      /(?:^|[\s"'`])-rest(?=\s|=|["'`]|$)/i.test(codeLine)
    );
  }
  if (item.category === "hooks" && item.method.startsWith("-")) {
    const bare = escapeRegex(item.method.slice(1));
    const flagRe = new RegExp("(?:^|[\\s\"'`])-" + bare + "\\b");
    const confRe = new RegExp("^\\s*" + bare + "\\s*=");
    return flagRe.test(codeLine) || confRe.test(codeLine);
  }
  if (item.category === "zmq") {
    const topic = escapeRegex(item.method);
    return new RegExp("(?:^|[\\s\"'`-])" + topic + "\\b", "i").test(codeLine);
  }
  if (AMBIGUOUS_METHODS.has(item.method)) {
    const m = escapeRegex(item.method);
    const cliRe = new RegExp(`\\b(?:zcash-cli|bitcoin-cli)(?:\\s+-[^\\s]+)*\\s+${m}\\b`);
    const jsonRe = new RegExp(`["']method["']\\s*:\\s*["']${m}["']`);
    const callRe = new RegExp(
      `(?:\\.\\s*${m}\\s*\\(|\\b(?:rpc|client|zcash)\\w*\\s*\\.\\s*(?:call|request|send|command)\\s*\\(\\s*["']${m}["'])`,
    );
    return cliRe.test(codeLine) || jsonRe.test(codeLine) || callRe.test(codeLine);
  }

  const m = escapeRegex(item.method);
  return new RegExp(`(?:^|[^a-zA-Z0-9_])${m}(?=$|[^a-zA-Z0-9_])`).test(codeLine);
}

function detectTriggeredHazards(
  item: RpcMigrationEntry,
  codeLine: string,
): readonly ParameterHazard[] {
  if (!item.hazards || item.hazards.length === 0) return [];
  const idx = codeLine.indexOf(item.method);
  const after = idx >= 0 ? codeLine.slice(idx + item.method.length) : codeLine;

  return item.hazards.filter((hazard) => {
    switch (hazard.id) {
      case "getblock-boolean-verbosity":
        return /\b(?:true|false)\b/.test(after);
      case "getrawtransaction-boolean-verbose":
        return (
          /\b(?:true|false)\b/.test(after) ||
          /\b(?:valueSat|spentTxId|spentIndex|spentHeight)\b/.test(codeLine)
        );
      case "getrawtransaction-zallet-blockhash":
        return /zallet/i.test(codeLine) && !/\bnull\b/.test(after);
      case "sendrawtransaction-allowhighfees":
        return /\b(?:true|false)\b/.test(after);
      case "z_getbalance-retired":
      case "z_gettotalbalance-watchonly":
        return true;
      case "z_mergetoaddress-wildcard":
        return /ANY_TADDR|ANY_SPROUT/.test(after);
      case "z_sendmany-explicit-fee":
        // Matches a 4th numeric fee parameter after minconf on CLI or in JSON params.
        return (
          /\]\s*['"]?\s+\d+\s+(?!null\b)\d*(?:\.\d+)/.test(after) ||
          /,\s*\d+\s*,\s*(?!null\b)\d+(?:\.\d+)?/.test(after)
        );
      case "z_sendmany-any-taddr":
        return /ANY_TADDR/.test(after);
      case "z_sendmany-sidecar-pool":
        return /zcashd-compat|sidecar/i.test(codeLine);
      case "z_shieldcoinbase-wildcard-star":
        return /["']\*["']|\s\*(?:\s|$)/.test(after);
      case "z_shieldcoinbase-explicit-fee":
        return (
          /\s["']?[a-zA-Z0-9_]+["']?\s+(?!null\b)\d*\.\d+/.test(after) ||
          /,\s*(?!null\b)\d*\.\d+/.test(after)
        );
      default:
        return false;
    }
  });
}

/**
 * Scans a pasted shell script, zcash.conf, curl command, or code snippet for
 * legacy zcashd RPCs, ZMQ topics, /rest/ paths, and notification hooks.
 */
export function scanMigrationSnippet(source: string): SnippetFinding[] {
  if (!source.trim()) return [];
  const lines = source.slice(0, 100_000).split(/\r?\n/);
  const findings: SnippetFinding[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) continue;

    const codeLine = stripInlineComment(raw);
    for (const item of SCAN_ENTRIES) {
      if (!matchesEntryOnLine(item, codeLine)) continue;
      findings.push({
        line: i + 1,
        snippet: trimmed.length > 160 ? `${trimmed.slice(0, 157)}...` : trimmed,
        entry: item,
        triggeredHazards: detectTriggeredHazards(item, codeLine),
      });
    }
  }

  return findings;
}
