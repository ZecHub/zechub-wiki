import { fireEvent, render, screen } from "@testing-library/react";
import SideMenu from "../SideMenu";

jest.mock("@/lib/authAndFetch", () => ({}));
jest.mock("next/navigation", () => ({ usePathname: () => "/guides/Long_Title" }));
jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ t: {} }) }));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));

describe("side menu Navigation toggle (below 1024 px)", () => {
  it("is a button that reports whether the menu it controls is open", () => {
    render(<SideMenu folder="guides" roots={["site/guides/Long_Title.md"]} />);
    const toggle = screen.getByRole("button", { name: "Navigation" });
    const nav = screen.getByRole("navigation", { hidden: true });

    expect(toggle).toHaveAttribute("type", "button");
    expect(nav.id).not.toBe("");
    expect(toggle).toHaveAttribute("aria-controls", nav.id);
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
