import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Navigation from "../Navigation/Navigation";

let mockLocale = "en";
let mockNavigationLabels: Record<string, string> = {
  back: "Back",
  learnZcash: "Learn Zcash",
  governance: "Governance",
};

jest.mock("next/navigation", () => ({
  usePathname: () => `/${mockLocale}`,
}));

jest.mock("next-themes", () => ({
  useTheme: () => ({ theme: "light", setTheme: jest.fn() }),
}));

jest.mock("@/i18n/navigation", () => ({
  Link: ({
    children,
    prefetch: _prefetch,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => (
    <a {...props}>{children}</a>
  ),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      navigation: mockNavigationLabels,
    },
    locale: mockLocale,
  }),
}));

jest.mock("../Navigation/ZecPrice", () => { const ZecPrice = () => <div data-testid="zec-price" />; ZecPrice.displayName = "ZecPrice"; return ZecPrice; });
jest.mock("../SearchBar", () => () => null);
jest.mock("../MyPath/PathEntry", () => ({
  PathEntry: () => <div data-testid="path-entry" />,
}));
jest.mock("../ColorThemePicker", () => { const ColorThemePicker = () => <button type="button">Theme color</button>; ColorThemePicker.displayName = "ColorThemePicker"; return ColorThemePicker; });
jest.mock("../LanguageSwitcher", () => ({
  LanguageSwitcher: () => <button type="button">Language</button>,
}));
jest.mock("@/components/UI/DonationBtn", () => { const DonationBtn = () => <button type="button">Donate</button>; DonationBtn.displayName = "DonationBtn"; return DonationBtn; });

describe("MobileDrawer keyboard focus transitions (#1358)", () => {
  beforeEach(() => {
    mockLocale = "en";
    mockNavigationLabels = {
      back: "Back",
      learnZcash: "Learn Zcash",
      governance: "Governance",
    };
  });

  it("moves focus to the section heading on enter and restores it to the section button on Back", async () => {
    const user = userEvent.setup();
    render(<Navigation searchItems={[]} />);

    const openBtn = await screen.findByRole("button", { name: "Open menu" });
    await user.click(openBtn);

    const drawer = await screen.findByRole("dialog");
    const inDrawer = within(drawer);

    const sectionBtn = await inDrawer.findByRole("button", { name: "Learn Zcash" });
    sectionBtn.focus();
    expect(sectionBtn).toHaveFocus();

    await user.keyboard("{Enter}");

    const heading = await inDrawer.findByRole("heading", { name: "Learn Zcash" });
    await waitFor(() => {
      expect(heading).toHaveFocus();
    });

    const backBtn = inDrawer.getByRole("button", { name: /back/i });
    backBtn.focus();
    await user.keyboard("{Enter}");

    const restoredBtn = await inDrawer.findByRole("button", { name: "Learn Zcash" });
    await waitFor(() => {
      expect(restoredBtn).toHaveFocus();
    });
  });

  it("restores focus cleanly for localized sections (e.g. Gobernanza) without stealing initial open focus", async () => {
    mockLocale = "es";
    mockNavigationLabels = {
      back: "Volver",
      learnZcash: "Aprender Zcash",
      governance: "Gobernanza",
    };

    const user = userEvent.setup();
    render(<Navigation searchItems={[]} />);

    const openBtn = await screen.findByRole("button", { name: "Open menu" });
    await user.click(openBtn);

    const drawer = await screen.findByRole("dialog");
    const inDrawer = within(drawer);

    const govBtn = await inDrawer.findByRole("button", { name: "Gobernanza" });
    expect(govBtn).not.toHaveFocus();

    govBtn.focus();
    await user.keyboard("{Enter}");

    const heading = await inDrawer.findByRole("heading", { name: "Gobernanza" });
    await waitFor(() => {
      expect(heading).toHaveFocus();
    });

    // Shift+Tab twice from heading reaches Close menu -> Volver (Back), then Enter returns to Gobernanza.
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    const backBtn = inDrawer.getByRole("button", { name: /volver/i });
    expect(backBtn).toHaveFocus();
    await user.keyboard("{Enter}");

    const restoredGov = await inDrawer.findByRole("button", { name: "Gobernanza" });
    await waitFor(() => {
      expect(restoredGov).toHaveFocus();
    });

    // Next Tab after Back continues through the section list instead of resetting to ZecHub home.
    await user.tab();
    const homeLink = inDrawer.getByRole("link", { name: "ZecHub home" });
    expect(homeLink).not.toHaveFocus();
  });
});
