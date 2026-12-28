/** @jest-environment node */
import { bech32, bech32m } from "bech32";
import { f4jumble } from "../../zip316/f4jumble";
import { readAddress } from "../address";

/** A made-up unified address with receivers of these types (ZIP 316). */
function unified(types: number[], prefix = "u"): string {
  const lengths: Record<number, number> = { 0: 20, 1: 20, 2: 43, 3: 43, 0xe0: 4 };
  const items = types.flatMap((type) => [type, lengths[type], ...new Array<number>(lengths[type]).fill(type + 7)]);
  const padding = Array.from(prefix.padEnd(16, "\0"), (character) => character.charCodeAt(0));
  return bech32m.encode(prefix, bech32m.toWords(f4jumble(Uint8Array.from([...items, ...padding]))), 1000);
}
const SPROUT = "zcU1Cd6zYyZCd2VJF8yKgmzjxdiiU1rgTTjEwoN1CGUWCziPkUTXUjXmX7TMqdMNsTfuiGN1jQoVN4kGxUR4sAPN4XZ7pxb";
const SAPLING = bech32.encode("zs", bech32.toWords(new Uint8Array(43).fill(9)), 200);
const words = (count: number) => Array.from({ length: count }, (_, k) => ["zebra", "apple", "river", "stone"][k % 4]).join(" ");

it("knows a Sapling address, whole or shortened", () => {
  expect(readAddress(SAPLING)).toBe("sapling");
  expect(readAddress(`  ${SAPLING.slice(0, 40)}\n${SAPLING.slice(40)} `)).toBe("sapling");
  expect(readAddress(`${SAPLING.slice(0, 9)}…${SAPLING.slice(-4)}`)).toBe("sapling");
  expect(readAddress(SAPLING.toUpperCase())).toBe("sapling");
  expect(readAddress(`zcash:${SAPLING}?amount=1`)).toBe("sapling");
});

it("looks into a unified address", () => {
  expect(readAddress(unified([2, 3]))).toBe("mixed");
  expect(readAddress(unified([0, 2, 3]))).toBe("mixed");
  expect(readAddress(unified([3]))).toBe("none");
  expect(readAddress(unified([0, 3]))).toBe("none");
  expect(readAddress(unified([3, 0xe0], "zu"))).toBe("none");
  expect(readAddress(unified([2, 3, 0xe0], "zu"))).toBe("mixed");
});

it("calls it a Sapling address when private ZEC can't go anywhere else", () => {
  expect(readAddress(unified([0, 2]))).toBe("sapling");
});

// From https://github.com/zcash/zcash-test-vectors, unified_address.
it.each([
  ["u187vrwl4ampyxd5m6aj38n4ndkmj8v6gs97hkt23aps3sn5k89a0gk2smluexgdprcrtm56ezc5c7tjwlrnnl79tjtrxmqd42c5mpyz7g", "sapling"],
  ["u1ay3aawlldjrmxqnjf5medr5ma6p3acnet464ht8lmwplq5cd3ugytcmlf96rrmtgwldc75x94qn4n8pgen36y8tywlq6yjk7lkf3fa8wzjrav8z2xpxqnrnmjxh8tmz6jhfh425t7f3vy6p4pd3zmqayq49efl2c4xydc0gszg660q9p", "mixed"],
  ["u1ddnjsdcpm36r6aq79n3s68shjweksnmwtdltrh046s8m6xcws9ygyawalxx8n6hg6vegk0wh8zjnafxgh6msppjsljvyt0ynece3lvm0", "none"],
])("reads the official test address %.12s… as %s", (address, found) => {
  expect(readAddress(address)).toBe(found);
});

it("asks for the whole address when a unified one is cut off or mistyped", () => {
  const address = unified([2, 3]);
  expect(readAddress(address.slice(0, -3))).toBe("broken");
  expect(readAddress(`${address.slice(0, 10)}…${address.slice(-4)}`)).toBe("broken");
  expect(readAddress(address.slice(0, 30) + (address[30] === "q" ? "p" : "q") + address.slice(31))).toBe("broken");
});

it("knows the public ones", () => {
  for (const address of ["t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs", "t3Vz22vK5z2LcKEdg16Yv4FFneEL1zg9ojd", "tex1s2rt77ggv6q989lr49rkgzmh5slsksa9khdgte", `tu1${"q".repeat(60)}`])
    expect([address, readAddress(address)]).toEqual([address, "public"]);
});

it("knows Sprout and test addresses", () => {
  expect(readAddress(SPROUT)).toBe("sprout");
  for (const address of ["utest1abc", "ztestsapling1abc", "tmHsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs", "t2Vz22vK5z2LcKEdg16Yv4FFneEL1zg9ojd", "textest1abc"])
    expect([address, readAddress(address)]).toEqual([address, "testnet"]);
});

it("knows a secret in every shape people keep it in", () => {
  for (const secret of [
    "secret-extended-key-main1qwerty",
    "my key: secret-extended-key-main1qwerty",
    "secret-spending-key-main1qwerty",
    "xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi",
    `SK${"x".repeat(51)}`,
    `5${"H".repeat(50)}`,
    `K${"x".repeat(51)}`,
    `L${"x".repeat(51)}`,
    words(12),
    words(24),
    words(23),
    `seed: ${words(24)}`,
    words(24).replaceAll(" ", "\n"),
    words(12).replaceAll(" ", ", "),
    words(12).replaceAll(" ", "-"),
    Array.from(words(24).split(" "), (word, k) => `${k + 1}. ${word}`).join(" "),
    "的一是在不了有和人这中大",
    `${words(24)}\n${SAPLING}`,
    `${SAPLING}\n${words(12)}`,
    `${SAPLING}?memo=${words(12)}`,
    ...["/", ".", "+", "=", "\u200b", " · "].map((between) => words(12).replaceAll(" ", between)),
    Array.from(words(12).split(" "), (word, k) => `${word}${k + 1}`).join(" "),
    `"5${"H".repeat(50)}"`,
    `privkey:K${"x".repeat(51)}`,
    `6P${"x".repeat(56)}`,
  ]) expect([secret, readAddress(secret)]).toEqual([secret, "secret"]);
});

it("doesn't take an address in small groups for seed words", () => {
  const inGroups = (address: string) => address.replace(/.{4}/g, "$& ");
  expect(readAddress(inGroups(SAPLING))).toBe("sapling");
  expect(readAddress(inGroups(unified([0, 2, 3])))).toBe("mixed");
  expect(readAddress(inGroups(unified([0, 3])))).toBe("none");
  expect(readAddress(inGroups(SPROUT))).toBe("sprout");
});

it("still knows seed words when Zcash stands in front of them", () => {
  for (const front of ["zcash", "Zcash", "ZCASH", "Zcash wallet", "zcashd", "Zcash\n"])
    for (const count of [12, 24]) expect([front, count, readAddress(`${front} ${words(count)}`)]).toEqual([front, count, "secret"]);
});

it("knows a viewing key", () => {
  for (const key of ["uview1abc", "uivk1abc", "uvf1abc", "zxviews1abc", "zivks1abc", "xpub6abc", "ZiVKkeb8STw7kpJQsjRCQKovQBciPcfjkpajuuS25DTXSQSVasnq4BkyaMLBBxAkZ8fv6f18woWgaA8W7kGvYp1C1ESaWGjwV"])
    expect([key, readAddress(key)]).toEqual([key, "viewingKey"]);
});

it("doesn't guess", () => {
  expect(readAddress("   ")).toBe("empty");
  for (const text of ["hello", "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq", "ab".repeat(32), "is my zec safe", "t1", "zc", "u", "zs"])
    expect([text, readAddress(text)]).toEqual([text, "unknown"]);
});
