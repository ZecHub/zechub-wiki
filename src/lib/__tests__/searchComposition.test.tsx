import React from "react";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import SearchBar from "@/components/SearchBar";

let mockBodyResults: { name: string; desc: string; url: string }[] = [];
jest.mock("@/components/SearchBar/useBodyResults", () => ({
  useBodyResults: () => mockBodyResults,
}));

const mockPush = jest.fn();

jest.mock("@/i18n/navigation", () => ({
  Link: React.forwardRef<HTMLAnchorElement, React.ComponentProps<"a">>(
    function Link(props, ref) {
      return <a {...props} ref={ref} />;
    },
  ),
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { common: {} } }),
}));

jest.mock("@/hooks/useDarkModeContext", () => ({
  useDarkModeContext: () => ({ dark: false }),
}));

jest.mock("@/components/AIAssistant", () => ({
  __esModule: true,
  default: ({ autoSendQuery, autoSendNonce }: {
    autoSendQuery: string;
    autoSendNonce: number;
  }) => (
    <div
      data-testid="ai-panel"
      data-query={autoSendQuery}
      data-nonce={autoSendNonce}
    />
  ),
}));

const items = [
  { name: "日本語 入門", desc: "Getting started", url: "/start-here/intro" },
  { name: "日本語 道具", desc: "Using tools", url: "/guides/tools" },
  { name: "日本語 資料", desc: "Further reading", url: "/guides/reference" },
];

async function openSearch() {
  const onClose = jest.fn();
  render(<SearchBar openSearch setOpenSearch={onClose} searchItems={items} />);
  const input = await screen.findByRole("searchbox", { name: "Search" });
  fireEvent.change(input, { target: { value: "日本語" } });
  return { input, onClose };
}

function press(input: HTMLElement, init: KeyboardEventInit) {
  const event = createEvent.keyDown(input, { ...init, bubbles: true, cancelable: true });
  fireEvent(input, event);
  return event;
}

function selectedLink() {
  return screen.getAllByRole("link").find((link) => link.dataset.selected === "true");
}

beforeEach(() => {
  mockPush.mockClear();
  mockBodyResults = [];
});

describe("SearchBar selection", () => {
  it("resets the suggestions on close and reopen", async () => {
    const props = { setOpenSearch: jest.fn(), searchItems: items };
    const { rerender } = render(<SearchBar {...props} openSearch />);
    const input = await screen.findByRole("searchbox", { name: "Search" });
    press(input, { key: "ArrowDown" });
    press(input, { key: "Enter" });
    expect(mockPush).toHaveBeenCalledWith(items[1].url);
    expect(props.setOpenSearch).toHaveBeenCalledWith(false);
    rerender(<SearchBar {...props} openSearch={false} />);
    rerender(<SearchBar {...props} openSearch />);
    await screen.findByRole("searchbox", { name: "Search" });
    expect(selectedLink()).toHaveAttribute("href", items[0].url);
  });

  it("opens the only remaining hit after narrowing a query", async () => {
    const { input } = await openSearch();
    press(input, { key: "ArrowDown" });
    press(input, { key: "ArrowDown" });

    fireEvent.change(input, { target: { value: "日本語 入門" } });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    press(input, { key: "Enter" });
    expect(mockPush).toHaveBeenCalledWith(items[0].url);
  });

  it("starts a new query at the first hit even when the old index still fits", async () => {
    const { input } = await openSearch();
    press(input, { key: "ArrowDown" });
    fireEvent.change(input, { target: { value: "guides" } });

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(selectedLink()).toBe(links[0]);
  });

  it("keeps the highlight and Enter in sync when the list shrinks", async () => {
    const props = { openSearch: true, setOpenSearch: jest.fn() };
    const { rerender } = render(<SearchBar {...props} searchItems={items} />);
    const input = await screen.findByRole("searchbox", { name: "Search" });
    press(input, { key: "ArrowDown" });
    press(input, { key: "ArrowDown" });

    rerender(<SearchBar {...props} searchItems={items.slice(0, 2)} />);
    expect(selectedLink()).toHaveAttribute("href", items[1].url);
    press(input, { key: "Enter" });
    expect(mockPush).toHaveBeenCalledWith(items[1].url);
  });
});

describe("SearchBar IME composition", () => {
  it("leaves composing Enter to the IME, then opens the result after composition ends", async () => {
    const { input, onClose } = await openSearch();
    fireEvent.compositionStart(input);
    const composing = press(input, { key: "Enter", isComposing: true });

    expect(mockPush).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(composing.defaultPrevented).toBe(false);
    expect(input).toHaveValue("日本語");

    fireEvent.compositionEnd(input, { data: "日本語" });
    const committed = press(input, { key: "Enter", isComposing: false });
    expect(committed.defaultPrevented).toBe(true);
    expect(mockPush).toHaveBeenCalledWith(items[0].url);
    expect(onClose).toHaveBeenCalledWith(false);
  });

  it.each(["ArrowDown", "ArrowUp"])("does not change the selected result for composing %s", async (key) => {
    const { input } = await openSearch();
    press(input, { key: "ArrowDown" });
    const selected = selectedLink();
    expect(selected).toHaveAttribute("href", items[1].url);

    fireEvent.compositionStart(input);
    const event = press(input, { key, isComposing: true });

    expect(selectedLink()).toBe(selected);
    expect(event.defaultPrevented).toBe(false);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it.each(["ctrlKey", "metaKey"] as const)("does not send an AI query for composing %s+Enter", async (modifier) => {
    const { input, onClose } = await openSearch();
    fireEvent.compositionStart(input);
    const event = press(input, { key: "Enter", [modifier]: true, isComposing: true });

    expect(screen.getByTestId("ai-panel")).toHaveAttribute("data-nonce", "0");
    expect(event.defaultPrevented).toBe(false);
    expect(screen.getByRole("searchbox", { name: "Search" })).toBe(input);
    expect(mockPush).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([false, true])("ignores the final keyCode 229 Enter when isComposing is already false (Ctrl: %s)", async (ctrlKey) => {
    const { input, onClose } = await openSearch();
    fireEvent.compositionStart(input);
    fireEvent.compositionEnd(input, { data: "日本語" });
    const event = press(input, { key: "Enter", keyCode: 229, isComposing: false, ctrlKey });

    expect(mockPush).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId("ai-panel")).toHaveAttribute("data-nonce", "0");
    expect(event.defaultPrevented).toBe(false);
    expect(screen.getByRole("searchbox", { name: "Search" })).toBe(input);
  });

  it("preserves ordinary arrow selection and Enter navigation", async () => {
    const { input, onClose } = await openSearch();
    expect(press(input, { key: "ArrowDown" }).defaultPrevented).toBe(true);
    press(input, { key: "ArrowDown" });
    expect(selectedLink()).toHaveAttribute("href", items[2].url);
    expect(press(input, { key: "ArrowUp" }).defaultPrevented).toBe(true);
    expect(selectedLink()).toHaveAttribute("href", items[1].url);

    press(input, { key: "Enter" });
    expect(mockPush).toHaveBeenCalledWith(items[1].url);
    expect(onClose).toHaveBeenCalledWith(false);
  });

  it.each(["ctrlKey", "metaKey"] as const)("preserves %s+Enter after composition ends", async (modifier) => {
    const { input, onClose } = await openSearch();
    fireEvent.compositionStart(input);
    fireEvent.compositionEnd(input, { data: "日本語" });
    const event = press(input, { key: "Enter", [modifier]: true, isComposing: false });

    expect(event.defaultPrevented).toBe(true);
    expect(screen.queryByRole("searchbox", { name: "Search" })).not.toBeInTheDocument();
    expect(screen.getByTestId("ai-panel")).toHaveAttribute("data-query", "日本語");
    expect(screen.getByTestId("ai-panel")).toHaveAttribute("data-nonce", "1");
    expect(mockPush).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("SearchBar arrow-key announcement", () => {
  const status = () => screen.getByRole("status");

  it("has an empty, visually hidden live region before anything is chosen", async () => {
    render(<SearchBar openSearch setOpenSearch={jest.fn()} searchItems={items} />);
    await screen.findByRole("searchbox", { name: "Search" });
    expect(status()).toHaveClass("sr-only");
    expect(status()).toHaveAttribute("aria-live", "polite");
    expect(status()).toBeEmptyDOMElement();
  });

  it("stays silent while typing, even when the top hit changes", async () => {
    const { input } = await openSearch();
    expect(selectedLink()).toHaveAttribute("href", items[0].url);
    expect(status()).toBeEmptyDOMElement();
    fireEvent.change(input, { target: { value: "guides" } });
    expect(selectedLink()).toHaveAttribute("href", items[1].url);
    expect(status()).toBeEmptyDOMElement();
  });

  it("reads the highlighted row and its position after ArrowDown and ArrowUp", async () => {
    const { input } = await openSearch();
    press(input, { key: "ArrowDown" });
    expect(status()).toHaveTextContent("2 / 3: 日本語 道具");
    press(input, { key: "ArrowUp" });
    expect(status()).toHaveTextContent("1 / 3: 日本語 入門");
  });

  it("does not change the text when more results arrive under the same row", async () => {
    const props = { openSearch: true, setOpenSearch: jest.fn(), searchItems: items };
    const { rerender } = render(<SearchBar {...props} />);
    const input = await screen.findByRole("searchbox", { name: "Search" });
    fireEvent.change(input, { target: { value: "日本語" } });
    press(input, { key: "ArrowDown" });
    expect(status()).toHaveTextContent("2 / 3: 日本語 道具");

    mockBodyResults = [{ name: "Body hit", desc: "From the page body", url: "/guides/body" }];
    rerender(<SearchBar {...props} />);
    expect(screen.getAllByRole("link")).toHaveLength(4);
    expect(selectedLink()).toHaveAttribute("href", items[1].url);
    expect(status()).toHaveTextContent("2 / 3: 日本語 道具");

    press(input, { key: "ArrowDown" });
    expect(status()).toHaveTextContent("3 / 4: 日本語 資料");
  });

  it("does not announce a row highlighted by the mouse", async () => {
    await openSearch();
    fireEvent.mouseEnter(screen.getAllByRole("link")[2]);
    expect(selectedLink()).toHaveAttribute("href", items[2].url);
    expect(status()).toBeEmptyDOMElement();
  });

  it("goes quiet when the query changes, until the next arrow key", async () => {
    const { input } = await openSearch();
    press(input, { key: "ArrowDown" });
    expect(status()).toHaveTextContent("2 / 3:");

    fireEvent.change(input, { target: { value: "guides" } });
    expect(status()).toBeEmptyDOMElement();

    press(input, { key: "ArrowDown" });
    expect(status()).toHaveTextContent("2 / 2: 日本語 資料");
  });

  it("starts silent again after the dialog is closed and reopened", async () => {
    const props = { setOpenSearch: jest.fn(), searchItems: items };
    const { rerender } = render(<SearchBar {...props} openSearch />);
    const input = await screen.findByRole("searchbox", { name: "Search" });
    press(input, { key: "ArrowDown" });
    press(input, { key: "Enter" });
    rerender(<SearchBar {...props} openSearch={false} />);
    rerender(<SearchBar {...props} openSearch />);
    await screen.findByRole("searchbox", { name: "Search" });
    expect(status()).toBeEmptyDOMElement();
  });
});
