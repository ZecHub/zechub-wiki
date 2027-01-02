import { render, screen, within } from "@testing-library/react";
import DeveloperPage from "./DeveloperPage";

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {}, locale: "en" }),
}));

// Pulls in next/cache, which needs a server runtime.
jest.mock("@/lib/helpers", () => ({ genMetadata: () => ({}) }));

const panel = (tab: RegExp) => {
  const button = screen.getByRole("tab", { name: tab });
  return {
    badge: Number(button.textContent?.match(/\d+$/)?.[0]),
    el: document.getElementById(button.getAttribute("aria-controls")!)!,
  };
};

describe("Developers page documentation tabs", () => {
  beforeEach(() => render(<DeveloperPage />));

  it.each([/^Introductions/, /^SDKs/, /^Advanced/])("%s shows every card its badge counts", (tab) => {
    const { badge, el } = panel(tab);
    const cards = [...el.querySelectorAll("a")].map((a) => a.textContent);
    expect(badge).toBeGreaterThan(0);
    expect(cards).toHaveLength(badge);
    expect(new Set(cards).size).toBe(badge);
  });

  it.each([
    ["librustzcash", "Core libraries"],
    ["Zcash Swift Wallet SDK", "Mobile"],
    ["Zcash JS", "Web and JavaScript"],
  ])("lists %s under %s", (sdk, group) => {
    const { el } = panel(/^SDKs/);
    const heading = within(el).getByText(group);
    expect(within(heading.parentElement!).getByText(sdk)).toBeInTheDocument();
  });
});
