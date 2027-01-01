import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import SearchBar from "@/components/SearchBar";

jest.mock("@/components/SearchBar/useBodyResults", () => ({
  useBodyResults: () => [],
}));

jest.mock("@/i18n/navigation", () => ({
  Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { common: {} } }),
}));

jest.mock("@/hooks/useDarkModeContext", () => ({
  useDarkModeContext: () => ({ dark: false }),
}));

// Both ship as ES modules, which Jest does not transform here.
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock("remark-gfm", () => ({ __esModule: true, default: () => {} }));

const items = [{ name: "Wallets", desc: "Pick a wallet", url: "/wallets" }];
const originalFetch = global.fetch;
const originalScrollIntoView = Element.prototype.scrollIntoView;

beforeEach(() => {
  sessionStorage.clear();
  Element.prototype.scrollIntoView = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

it("asks the AI once, not again when the search is reopened", async () => {
  const fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ answer: "An answer" }) }));
  global.fetch = fetchMock as unknown as typeof fetch;
  const props = { setOpenSearch: jest.fn(), searchItems: items };

  const { rerender } = render(<SearchBar {...props} openSearch />);
  const input = await screen.findByRole("searchbox", { name: "Search" });
  fireEvent.change(input, { target: { value: "what is a memo" } });
  fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
  expect(await screen.findByText("An answer")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(props.setOpenSearch).toHaveBeenCalledWith(false);
  rerender(<SearchBar {...props} openSearch={false} />);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  rerender(<SearchBar {...props} openSearch />);
  await screen.findByRole("searchbox", { name: "Search" });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
