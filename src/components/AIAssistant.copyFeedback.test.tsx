import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import AIAssistantPanel from "./AIAssistant";

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock("remark-gfm", () => ({ __esModule: true, default: () => {} }));

const ANSWER = "This is a test assistant response.";
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
const originalFetch = global.fetch;
const originalScrollIntoView = Element.prototype.scrollIntoView;

beforeEach(() => {
  jest.useFakeTimers();
  sessionStorage.clear();
  Element.prototype.scrollIntoView = jest.fn();
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ answer: ANSWER }),
  }) as jest.Mock;
});

afterEach(() => {
  cleanup();
  jest.clearAllTimers();
  jest.useRealTimers();
  global.fetch = originalFetch;
  Element.prototype.scrollIntoView = originalScrollIntoView;
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

function setClipboard(writeText: jest.Mock) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
}

async function renderAssistantResponse(writeText: jest.Mock) {
  setClipboard(writeText);
  render(<AIAssistantPanel />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Explain a test topic" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  });
  act(() => jest.runOnlyPendingTimers());
  expect(await screen.findByText(ANSWER)).toBeInTheDocument();
}

async function clickCopy() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy response" }));
  });
}

describe("AI assistant response clipboard feedback", () => {
  it("shows copied feedback after a successful write", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    await renderAssistantResponse(writeText);

    await clickCopy();

    expect(writeText).toHaveBeenCalledWith(ANSWER);
    expect(screen.getByRole("button", { name: "Copy response" })).toHaveTextContent("Copied");
  });

  it("preserves the existing behavior when clipboard writing fails", async () => {
    const writeText = jest.fn().mockRejectedValue(new Error("Permission denied"));
    await renderAssistantResponse(writeText);

    await clickCopy();

    expect(screen.getByRole("button", { name: "Copy response" })).not.toHaveTextContent("Copied");
  });

  it("restarts the feedback duration and clears its timer on unmount", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    const { unmount } = render(<AIAssistantPanel />);
    setClipboard(writeText);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Explain a test topic" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    });
    act(() => jest.runOnlyPendingTimers());
    await screen.findByText(ANSWER);

    await clickCopy();
    act(() => jest.advanceTimersByTime(1500));
    await clickCopy();
    act(() => jest.advanceTimersByTime(500));
    expect(screen.getByRole("button", { name: "Copy response" })).toHaveTextContent("Copied");
    act(() => jest.advanceTimersByTime(1499));
    expect(screen.getByRole("button", { name: "Copy response" })).toHaveTextContent("Copied");
    act(() => jest.advanceTimersByTime(1));
    expect(screen.getByRole("button", { name: "Copy response" })).not.toHaveTextContent("Copied");

    await clickCopy();
    const timerCount = jest.getTimerCount();
    expect(timerCount).toBeGreaterThan(0);
    unmount();
    expect(jest.getTimerCount()).toBe(timerCount - 1);
  });
});
