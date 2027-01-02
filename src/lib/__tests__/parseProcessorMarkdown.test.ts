import { parseProcessorMarkdown } from "../parseProcessorMarkdown";

const entry = (title: string, body: string) => `## ${title}\n\n${body}\n\n---\n\n`;

describe("parseProcessorMarkdown", () => {
  it("reads the notice and the fields under it, and drops the logo tag from the name", () => {
    const [plisio] = parseProcessorMarkdown(
      entry(
        'Plisio <img src="/content-images/plisio-wordmark.png" alt="Plisio logo" />',
        [
          "> **Site unreachable.** plisio.net no longer resolves.",
          "",
          "- **Support Type**: Transparent (not documented)",
          "- **Description**: A payment gateway.",
          "- **URL**: plisio.net (currently unreachable)",
        ].join("\n"),
      ),
    );

    expect(plisio).toEqual({
      name: "Plisio",
      supportType: "Transparent (not documented)",
      description: "A payment gateway.",
      url: "",
      logoUrl: "/content-images/plisio-wordmark.png",
      notice: "Site unreachable.",
    });
  });

  it("reads French and Chinese colons", () => {
    const items = parseProcessorMarkdown(
      entry(
        "[CipherPay](https://www.cipherpay.app)",
        "- **Type de prise en charge** : Protégé\n- **Description** : Acceptez Zcash.",
      ) +
        entry(
          "[ZGo](https://zgo.cash/)",
          "- **支持类型**：屏蔽\n- **简介**：接受 Zcash。",
        ),
    );

    expect(items.map((i) => [i.supportType, i.description])).toEqual([
      ["Protégé", "Acceptez Zcash."],
      ["屏蔽", "接受 Zcash。"],
    ]);
  });

  it("lists processors on pages that have no field bullets or rules", () => {
    const items = parseProcessorMarkdown(
      [
        "# Processori",
        "## Quale scegliere",
        "Usa BTCPay Server.",
        "## [CipherPay](https://www.cipherpay.app)",
        "*Accetta Zcash in pochi minuti.*",
        "Solo Orchard.",
        "## [ZGo](https://zgo.cash/)",
        "*Punto vendita.*",
        "## Mantenere accurata questa pagina",
        "Apri una pull request.",
      ].join("\n\n"),
    );

    expect(items.map((i) => [i.name, i.description])).toEqual([
      ["CipherPay", "Accetta Zcash in pochi minuti."],
      ["ZGo", "Punto vendita."],
    ]);
  });
});
