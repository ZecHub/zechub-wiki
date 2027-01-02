import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import SearchBar from "@/components/SearchBar";

let mockLocale = "en";

jest.mock("@/components/SearchBar/useBodyResults", () => ({ useBodyResults: () => [] }));
jest.mock("@/i18n/navigation", () => ({
  Link: (props: React.ComponentProps<"a">) => <a {...props} />,
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/context/LanguageContext", () => {
  const t = { common: {} };
  return { useLanguage: () => ({ t, locale: mockLocale }) };
});
jest.mock("@/components/AIAssistant", () => ({ __esModule: true, default: () => null }));

const items = [{ name: "Halving", desc: "All about the next halving", url: "/halving" }];
const SECTION = "/start-here/zcash-monetary-policy#when-the-next-halving-happens";

async function ask(locale: string) {
  mockLocale = locale;
  render(<SearchBar openSearch setOpenSearch={jest.fn()} searchItems={items} />);
  fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "when is the next halving" } });
}
const results = () => screen.getAllByRole("link").map((link) => link.getAttribute("href"));

it("leads from a common question to the section that answers it", async () => {
  await ask("en");
  await screen.findByRole("link", { name: /expected date/ });
  expect(results()).toEqual([SECTION, "/halving"]);
});

it("only knows them in English, because translated sections have other names", async () => {
  await ask("es");
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(results()).toEqual(["/halving"]);
});
