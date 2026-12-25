import { execFileSync } from "node:child_process";
import { detectZcashNetwork } from "@/app/[locale]/tools/helper";
import { ALL_PRACTICE_ADDRESSES, shortAddress } from "../addresses";

const REAL = [
  "t1Pt2KzGxNsdaLsLU2EDcKPcCWt3VeiGRpN",
  "zs1wrydakfyjclqp7h42tjnrulu7wrvwxqr4ey8hh299z0j4j3kxs23u29lxdt0cs9l3xddcg2qtjf",
  "u1zhgy24tweexhjcsstya5qqzrus4cgv0amasfv5jp6f3p3qvw265rugn8ref5djg472l5s382mwuffremffr7se6xjlh5exagwg2d6frs",
];

// The wiki's own address decoder, loaded the way the Tools page loads it. It is
// an ES module with WebAssembly, which Jest can't import, so Node runs it.
function accepted(addresses: readonly string[]): boolean[] {
  const script = `
    import { readFileSync } from "node:fs";
    import * as bindings from "@dismad/zaddr-wasm-parser/zaddr_wasm_parser_bg.js";
    const wasm = readFileSync("node_modules/@dismad/zaddr-wasm-parser/zaddr_wasm_parser_bg.wasm");
    const { instance } = await WebAssembly.instantiate(wasm, { "./zaddr_wasm_parser_bg.js": bindings });
    bindings.__wbg_set_wasm(instance.exports);
    instance.exports.__wbindgen_start();
    const valid = bindings.isZcashAddressValid ?? bindings.is_valid_zcash_address;
    console.log(JSON.stringify(JSON.parse(process.argv[1]).map((address) => valid(address))));
  `;
  return JSON.parse(
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", script, JSON.stringify(addresses)],
      { cwd: process.cwd(), encoding: "utf8" },
    ),
  );
}

describe("practice addresses", () => {
  it("are all refused by the wiki's own decoder, which accepts real ones", () => {
    expect(accepted(REAL)).toEqual(REAL.map(() => true));
    const results = accepted(ALL_PRACTICE_ADDRESSES);
    expect(ALL_PRACTICE_ADDRESSES.filter((_, i) => results[i])).toEqual([]);
    expect(results).toHaveLength(ALL_PRACTICE_ADDRESSES.length);
  });

  it("start like real ones and say that they are for practice", () => {
    for (const address of ALL_PRACTICE_ADDRESSES) {
      expect(address).toMatch(/^(u1|t1|zs1)practice/);
      expect(detectZcashNetwork(address)).toBe("mainnet");
    }
  });

  it("can be told apart, even shortened", () => {
    const short = ALL_PRACTICE_ADDRESSES.map(shortAddress);
    expect(new Set(short).size).toBe(short.length);
    for (const address of short) expect(address).toMatch(/^\w+practice….{4}$/);
  });
});
