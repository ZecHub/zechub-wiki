import { detectZcashNetwork } from "@/app/[locale]/tools/helper";
import revision2 from "./fixtures/revision2-addresses.json";

describe("detectZcashNetwork", () => {
  it.each([
    ["zu1", revision2.shieldedOnly, "mainnet"],
    ["tu1", revision2.transparentAndOrchard, "mainnet"],
    ["zutest1", revision2.testnetShieldedOnly, "testnet"],
    ["tutest1", revision2.testnetTransparent, "testnet"],
  ])("reads the network of a %s address", (_prefix, address, network) => {
    expect(detectZcashNetwork(address)).toBe(network);
  });
});
