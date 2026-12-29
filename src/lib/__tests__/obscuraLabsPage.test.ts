import { rewriteObscuraLabsPage } from "@/lib/pageOverrides/obscuraLabsPage";

describe("Obscura Labs page", () => {
  const page = rewriteObscuraLabsPage("# Obscura Labs\n\nAn organization in Nigeria.\n");

  it("does not send readers to zecfiat.com, which shows a hosting 404 page", () => {
    expect(page).not.toMatch(/\]\(https?:\/\/(www\.)?zecfiat\.com/);
  });

  it("links ZecFiat to the products section of the Obscura Labs website", () => {
    const section = page.slice(page.indexOf("## ZecFiat"), page.indexOf("## Areas of focus"));
    expect(section).toContain("(https://www.obscuralabs.org/#products)");
  });

  it("leaves pages that are not the Obscura Labs page alone", () => {
    expect(rewriteObscuraLabsPage("# Something else\n")).toBe("# Something else\n");
  });
});
