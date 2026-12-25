import { parseVenueMarkdown } from "../parseVenueMarkdown";

// Bullet labels as they appear in translations/<loc>/site/Using_Zcash/*.md.
describe("parseVenueMarkdown translated labels", () => {
  it.each([
    ["pt", "Site"],
    ["ru", "Сайт"],
    ["el", "Ιστότοπος"],
    ["fa", "وب\u200cسایت"],
    ["ha", "Shafin yanar gizo"],
    ["yo", "Ojú-òpó wẹ́ẹ̀bù"],
    ["id", "Situs web"],
  ])("reads the website bullet in %s", (_locale, label) => {
    const [venue] = parseVenueMarkdown(`### Nativeswap\n- ${label}: https://nativeswap.io/\n`);
    expect(venue.url).toBe("https://nativeswap.io/");
  });

  it.each([
    ["ar", "أزواج التداول", "الدعم", undefined],
    ["es", undefined, "Compatibilidad", undefined],
    ["fr", undefined, "Prise en charge", undefined],
    ["id", "Pasangan", "Mendukung", "Waktu deposit"],
    ["hi", "पेयर", "समर्थन", "डिपॉज़िट समय"],
    ["el", "Ζεύγη", "Υποστηρίζει", "Χρόνος κατάθεσης"],
  ])("reads the exchange bullets in %s", (_locale, pairs, support, deposit) => {
    const body = [
      pairs && `- ${pairs}: ZEC/BTC`,
      support && `- ${support}: Transparent`,
      deposit && `- ${deposit}: 10 min`,
    ].filter(Boolean);
    const [venue] = parseVenueMarkdown(`### [AltQuick](https://altquick.com)\n${body.join("\n")}\n`);

    expect(venue.pairs).toBe(pairs ? "ZEC/BTC" : undefined);
    expect(venue.support).toBe("Transparent");
    expect(venue.depositTime).toBe(deposit ? "10 min" : undefined);
  });
});
