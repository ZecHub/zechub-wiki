import { render, screen } from "@testing-library/react";
import SideMenu from "../SideMenu";

let mockLocale = "ru";
jest.mock("@/lib/authAndFetch", () => ({}));
jest.mock("next/navigation", () => ({ usePathname: () => "/guides/Long_Title" }));
jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ t: {}, locale: mockLocale }) }));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));

const item = "site/guides/Long_Title";
const key = "guides/Long_Title.md";
const russian = "Доказательства с нулевым разглашением и системы с выходами-приманками";

beforeEach(() => { mockLocale = "ru"; });

describe("sidebar locale integration", () => {
  it("renders the reviewed long Russian title and a separate English fallback", () => {
    render(<SideMenu folder="guides" roots={[item + ".md", "site/guides/Missing.md"]}
      titles={{ [key]: russian }} enTitles={{ "guides/Missing.md": "English fallback" }} />);
    expect(screen.getByRole("link", { name: russian })).toHaveAttribute("href", expect.stringContaining("#content"));
    expect(screen.getByRole("link", { name: "English fallback" })).toBeInTheDocument();
  });
  it.each(["en", "ar", "ja", "it"])("uses the original filename fallback for a long title in %s", (locale) => {
    mockLocale = locale;
    render(<SideMenu folder="guides" roots={[item + ".md"]} titles={{ [key]: "A long manifest title exceeding thirty-six characters" }} />);
    expect(screen.getByRole("link", { name: "Long Title" })).toBeInTheDocument();
  });
  it("renders markup-shaped Russian manifest text literally, never as HTML", () => {
    const title = '<img src=x onerror="alert(1)"> Русский заголовок';
    const { container } = render(<SideMenu folder="guides" roots={[item + ".md"]} titles={{ [key]: title }} />);
    expect(screen.getByRole("link", { name: title })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
});
