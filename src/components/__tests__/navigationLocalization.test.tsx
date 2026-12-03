import { fireEvent, render, screen, within } from "@testing-library/react";
import Navigation from "../Navigation/Navigation";
import FloatingExplore from "../FloatingExplore";
import { useLanguage } from "@/context/LanguageContext";
import ru from "../../../dictionaries/ru.json";

jest.mock("@/context/LanguageContext", () => ({ useLanguage: jest.fn() }));
jest.mock("next/navigation", () => ({ usePathname: () => "/ru/guides" }));
jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ src, alt, width, height }: React.ComponentProps<"img">) => <img src={src} alt={alt} width={width} height={height} />,
}));
jest.mock("@/i18n/navigation", () => ({
  usePathname: () => "/guides",
  Link: ({ children, prefetch: _prefetch, ...props }: React.ComponentProps<"a"> & { prefetch?: boolean }) => <a {...props}>{children}</a>,
}));
jest.mock("next-themes", () => ({ useTheme: () => ({ theme: "light", setTheme: jest.fn() }) }));
jest.mock("../Navigation/ZecPrice", () => () => null);
jest.mock("../SearchBar", () => () => null);
jest.mock("../ColorThemePicker", () => () => null);
jest.mock("../LanguageSwitcher", () => ({ LanguageSwitcher: () => null }));
jest.mock("../UI/DonationBtn", () => () => null);
jest.mock("../UI/Logo", () => () => <span>ZecHub</span>);

const languageState = {
  locale: "ru",
  setLocale: jest.fn(),
  currentLanguage: { code: "ru", label: "Russian", nativeLabel: "Русский", flag: "🇷🇺" },
  t: ru,
};

describe("Russian navigation chrome", () => {
  beforeEach(() => {
    jest.mocked(useLanguage).mockReturnValue(languageState);
  });

  it("renders the drawer shortcuts, section aliases and accessible controls in Russian", () => {
    render(<Navigation searchItems={[]} />);
    expect(screen.getByRole("navigation", { name: "Основная навигация" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Найти в вики или спросить ZecHub AI" })).toHaveAttribute("title", expect.stringContaining("Поиск"));
    fireEvent.click(screen.getByRole("button", { name: "Открыть меню" }));
    const drawer = screen.getByRole("dialog");
    expect(within(drawer).getByRole("link", { name: "Статистика" })).toHaveAttribute("href", "/dashboard");
    expect(within(drawer).getByRole("link", { name: "Визуализатор" })).toHaveAttribute("href", "/visualizer");
    within(drawer).getAllByRole("link", { name: "Разработчики" }).forEach((link) => {
      expect(link).toHaveAttribute("href", "/developers");
    });
    expect(within(drawer).getByRole("link", { name: "Задания за вознаграждение" })).toHaveAttribute("href", "https://bounties.zechub.wiki/");
    expect(within(drawer).getByRole("link", { name: "Задания за вознаграждение" })).toHaveAttribute("target", "_blank");
    expect(within(drawer).getByRole("link", { name: "Задания за вознаграждение" })).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(drawer).getByRole("navigation", { name: "Разделы" })).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole("button", { name: "Изучить Zcash" }));
    expect(within(drawer).getByRole("link", { name: "Основы Zcash" })).toBeInTheDocument();
    expect(within(drawer).getByText("Как работает Zcash")).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Закрыть меню" })).toBeInTheDocument();
  });

  it.each([
    { t: ru, nav: "Основная навигация", labels: ["Статистика", "Визуализатор", "Разработчики", "Задания за вознаграждение"] },
    { t: {}, nav: "Main", labels: ["Dashboard", "Visualizer", "Builders", "Bounties"] },
  ])("preserves desktop shortcut labels, tooltips and routes with $nav", ({ t, nav, labels }) => {
    jest.mocked(useLanguage).mockReturnValue({ ...languageState, t });
    render(<Navigation searchItems={[]} />);
    const primary = screen.getByRole("navigation", { name: nav });
    const hrefs = ["/dashboard", "/visualizer", "/developers", "https://bounties.zechub.wiki/"];
    labels.forEach((label, i) => {
      const link = within(primary).getByRole("link", { name: new RegExp(`^${label}`) });
      expect(link).toHaveAttribute("href", hrefs[i]);
      expect(within(link).getByRole("tooltip")).toHaveTextContent(label);
      if (i === 3) {
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
      } else {
        expect(link).not.toHaveAttribute("target");
      }
    });
  });

  it("localizes the floating menu heading and the evolution link", () => {
    render(<FloatingExplore />);
    fireEvent.click(screen.getAllByRole("button", { name: "Все разделы" })[0]);
    expect(screen.getByText("Все разделы Zcash")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Развитие Zcash/ })).toHaveAttribute("href", "/zcash-evolution");
  });

  it("retains English controls for a locale without the new labels", () => {
    jest.mocked(useLanguage).mockReturnValue({ ...languageState, t: {} });
    render(<Navigation searchItems={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(within(screen.getByRole("dialog")).getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard");
  });
});
