import { render, screen } from "@testing-library/react";
import ContinueReading from "../ContinueReading";
import ru from "../../../dictionaries/ru.json";

jest.mock("@/lib/authAndFetch", () => ({}));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));

const roots = [
  "site/Guides/Zero-Knowledge_vs_Decoys.md",
  "site/Guides/Zkool_Multisig.md",
];

describe("continue-reading localization", () => {
  it("localizes the next group and retains a long Russian page title", () => {
    const title = "Создание кошелька с мультиподписью в Zkool";
    expect(title.length).toBeGreaterThan(36);
    render(
      <ContinueReading
        folder="guides"
        slug="zero-knowledge-vs-decoys"
        roots={roots}
        titles={{ "Guides/Zkool_Multisig.md": title }}
        strings={ru.sideMenu.continueReading}
        groupLabels={ru.frontend.readingNextGroup}
      />,
    );
    expect(screen.getByRole("navigation", { name: "Продолжить чтение" })).toBeInTheDocument();
    expect(screen.getByText("Следующий шаг · Программные и аппаратные кошельки →")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(title) })).toHaveAttribute("href", "/guides/zkool-multisig#content");
  });

  it("keeps the English group fallback when the locale has no group labels", () => {
    render(<ContinueReading folder="guides" slug="zero-knowledge-vs-decoys" roots={roots} />);
    expect(screen.getByText("Next step · Wallets and hardware →")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/guides/zkool-multisig#content");
  });
});
