import { termFinder } from "../findTerms";

const found = (locale: string, terms: Record<string, string[]>, text: string) =>
  termFinder(locale, terms)(text).map(({ id, start, end }) => [id, text.slice(start, end)]);

describe("finds a word however it is written", () => {
  it.each([
    ["en", ["Viewing Key"], "Your viewing keys show it.", "viewing keys"],
    ["en", ["Shielded Address"], "Two Shielded Addresses.", "Shielded Addresses"],
    ["de", ["Transparente Adresse"], "Von transparenten Adressen kommt es.", "transparenten Adressen"],
    ["es", ["Dirección transparente"], "Hay direcciones transparentes.", "direcciones transparentes"],
    ["it", ["Indirizzo trasparente"], "Gli indirizzi trasparenti sono pubblici.", "indirizzi trasparenti"],
    ["fr", ["Clé de visualisation"], "Les clés de visualisation montrent tout.", "clés de visualisation"],
    ["ru", ["Прозрачный адрес"], "Перевод с прозрачного адреса виден.", "прозрачного адреса"],
    ["uk", ["Прозора адреса"], "Кошти на прозорій адресі видно.", "прозорій адресі"],
    ["el", ["Διαφανής διεύθυνση"], "Από διαφανείς διευθύνσεις.", "διαφανείς διευθύνσεις"],
    ["tr", ["Şeffaf adres"], "Şeffaf adresler herkese açıktır.", "Şeffaf adresler"],
    ["ar", ["عنوان شفاف"], "من العنوان الشفاف إلى المحفظة", "العنوان الشفاف"],
    ["fa", ["آدرس شفاف"], "از آدرس‌های شفاف", "آدرس‌های شفاف"],
    ["ja", ["透明アドレス"], "これは透明アドレスから届きます。", "透明アドレス"],
    ["zh", ["透明地址"], "从透明地址转出。", "透明地址"],
    ["ko", ["투명 주소"], "투명 주소에서 보냅니다.", "투명 주소"],
    ["hi", ["पारदर्शी पता"], "यह पारदर्शी पते से आया।", "पारदर्शी पते"],
  ])("%s", (locale, forms, text, hit) => {
    expect(found(locale, { t: forms }, text)).toEqual([["t", hit]]);
  });
});

it("doesn't find a word inside another word", () => {
  expect(found("en", { zip: ["ZIP"], halo: ["Halo"], ecc: ["ECC"] }, "zipped files, halogen and eccentric people")).toEqual([]);
  expect(found("ru", { x: ["Блок"] }, "разблокировать")).toEqual([]);
});

it("doesn't take memes for memos", () => {
  expect(found("es", { memo: ["memo"] }, "TRUMP y otros memes")).toEqual([]);
  expect(found("ru", { memo: ["мемо"] }, "популярные мемы")).toEqual([]);
  expect(found("es", { memo: ["memo"] }, "dos memos")).toEqual([["memo", "memos"]]);
});

it("takes names and abbreviations only the way they are written", () => {
  expect(found("en", { sapling: ["Sapling"], zebra: ["Zebra"] }, "We planted a sapling next to a zebra.")).toEqual([]);
  expect(found("en", { sapling: ["Sapling"], zebra: ["Zebra"] }, "Sapling and Zebra")).toEqual([["sapling", "Sapling"], ["zebra", "Zebra"]]);
});

it("finds Latin names inside Japanese text", () => {
  expect(found("ja", { orchard: ["Orchard"] }, "資金はOrchardプールにあります")).toEqual([["orchard", "Orchard"]]);
});

it("prefers the longest word at a place", () => {
  expect(found("en", { addr: ["Address"], ua: ["Unified Address"] }, "A unified address")).toEqual([["ua", "unified address"]]);
});

it("finds a word that has more than one name", () => {
  expect(found("en", { seed: ["Recovery Phrase", "seed phrase"] }, "Write down the seed phrase.")).toEqual([["seed", "seed phrase"]]);
});

it("doesn't take a version for the thing itself: NU6.3 is not NU6", () => {
  for (const locale of ["en", "de", "ja", "ko", "ar"]) {
    const find = termFinder(locale, { NU6: ["NU6"], Ironwood: ["Ironwood", "NU6.3"] });
    expect(find("NU6.1, NU6.2").map(({ id }) => id)).toEqual([]);
    expect(find("NU6.3, NU6.").map(({ id }) => id)).toEqual(["Ironwood", "NU6"]);
  }
});

it("doesn't find the first half of a Persian word that is joined: gatekeepers are no gate", () => {
  const find = (text: string) => found("fa", { gate: ["دروازه"], address: ["آدرس"] }, text);
  expect(find("به دروازه‌بانان نیازی نیست")).toEqual([]);
  const written = ["دروازه", "دروازه‌ها", "دروازه‌ای", "آدرس‌هایشان", "آدرس‌تان", "آدرس‌اش"];
  expect(find(written.join("، ")).map(([, word]) => word)).toEqual(written);
});
