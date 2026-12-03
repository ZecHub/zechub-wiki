import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useLanguage } from "@/context/LanguageContext";
import CodeBlock from "../MdxComponents/CodeBlock";
import { AddressSpecimen } from "../MdxComponents/AddressSpecimen";
import ExchangeLinkCard from "../MdxComponents/ExchangeLinkCard";
import EditPageLink from "../EditPageLink";
import ColorThemePicker from "../ColorThemePicker";
import LiteYouTube from "../LiteYouTube";
import ru from "../../../dictionaries/ru.json";

jest.mock("@/context/LanguageContext", () => ({ useLanguage: jest.fn() }));
jest.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme: jest.fn() }) }));

const state = {
  locale: "ru", setLocale: jest.fn(),
  currentLanguage: { code: "ru", label: "Russian", nativeLabel: "Русский", flag: "🇷🇺" },
  t: ru,
};
const writeText = jest.fn().mockResolvedValue(undefined);

beforeEach(() => {
  jest.mocked(useLanguage).mockReturnValue(state);
  writeText.mockClear();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});

it("localizes code controls while copying the original command", async () => {
  render(<CodeBlock><code>{"zcash-cli getblockchaininfo\n"}</code></CodeBlock>);
  fireEvent.click(screen.getByRole("button", { name: ru.articleUi.labels.copyCode }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("zcash-cli getblockchaininfo"));
  expect(await screen.findByRole("button", { name: ru.articleUi.labels.copied })).toBeInTheDocument();
});

it("localizes address metadata while preserving the copyable address", async () => {
  const address = "u1exampleAddress123456";
  render(<AddressSpecimen address={address} label="Orchard" />);
  expect(screen.getByText("Начинается с u1")).toBeInTheDocument();
  expect(screen.getByText(`Символов: ${address.length}`)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: ru.articleUi.labels.copyAddress }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(address));
});

it("localizes article links without changing destinations or external-link protections", () => {
  render(<><ExchangeLinkCard exname="Coinbase" exurl="https://www.coinbase.com/" />
    <EditPageLink href="https://github.com/zechub/zechub/edit/main/page.md" strings={ru.articleUi} /></>);
  const venue = screen.getByRole("link", { name: "Перейти на сайт Coinbase (откроется в новой вкладке)" });
  expect(venue).toHaveAttribute("href", "https://www.coinbase.com/");
  expect(venue).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getByRole("link", { name: `${ru.articleUi.editPage} ${ru.articleUi.editPageSuffix}` })).toHaveAttribute("target", "_blank");
});

it("retains original English controls when the locale has no article strings", () => {
  jest.mocked(useLanguage).mockReturnValue({ ...state, t: {} });
  render(<><CodeBlock><code>getblock</code></CodeBlock><ExchangeLinkCard exname="Coinbase" exurl="https://www.coinbase.com/" /></>);
  expect(screen.getByRole("button", { name: "Copy code" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Visit Coinbase (opens in a new tab)" })).toHaveTextContent("Visit website");
});

it("localizes appearance choices while retaining stable interface IDs", () => {
  const { unmount } = render(<ColorThemePicker withMode />);
  fireEvent.click(screen.getByRole("button", { name: "Внешний вид" }));
  expect(screen.getByRole("dialog", { name: "Внешний вид" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Для чтения/ }));
  expect(document.documentElement).toHaveAttribute("data-interface", "reader");
  expect(screen.getByRole("button", { name: "Тёмный" })).toBeInTheDocument();
  unmount();
  document.documentElement.removeAttribute("data-interface");
  localStorage.clear();
});


it("localizes YouTube consent while keeping the iframe behind an explicit click", () => {
  const { container } = render(<LiteYouTube videoId="example123" title="Демонстрация" />);
  expect(container.querySelector("iframe")).toBeNull();
  expect(screen.getByText(ru.articleUi.labels.youtubeConsentShort)).toBeInTheDocument();
  fireEvent.error(container.querySelector("img")!);
  expect(screen.getByText(ru.articleUi.labels.youtubeConsent)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Воспроизвести видео: Демонстрация" }));
  expect(container.querySelector("iframe")).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/example123?autoplay=1");
});
