import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FloatingExplore from "@/components/FloatingExplore";

jest.mock("@/i18n/navigation", () => ({
  Link: ({ href, ...props }: React.ComponentProps<"a">) => <a href={String(href)} {...props} />,
  usePathname: () => "/zcash-tech/payment-disclosures",
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));

describe("Floating Explore menu: Escape", () => {
  const user = userEvent.setup();

  // [0] is the round "Z" button (below 768 px), [1] the desktop menu button.
  it.each([
    ["mobile", 0],
    ["desktop", 1],
  ])("returns focus to the %s button that opened the menu", async (_name, index) => {
    render(<FloatingExplore />);
    const opener = screen.getAllByRole("button", { name: "Explore" })[index];
    await user.click(opener);
    const firstLink = screen.getByRole("link", { name: /Full Explore/ });
    firstLink.focus();
    expect(firstLink).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("link", { name: /Full Explore/ })).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });
});
