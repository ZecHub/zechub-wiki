import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import CodeBlock from "./CodeBlock";

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

beforeEach(() => jest.useFakeTimers());

afterEach(() => {
  cleanup();
  jest.clearAllTimers();
  jest.useRealTimers();
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

async function clickCopy() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /copy code|copied/i }));
  });
}

function setClipboard(writeText: jest.Mock) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
}

describe("CodeBlock clipboard feedback", () => {
  it("shows copied feedback after writing the code to the clipboard", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    render(<CodeBlock>const answer = 42;{"\n"}</CodeBlock>);

    await clickCopy();

    expect(writeText).toHaveBeenCalledWith("const answer = 42;");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("does not show copied feedback when clipboard writing fails", async () => {
    const writeText = jest.fn().mockRejectedValue(new Error("Permission denied"));
    setClipboard(writeText);
    render(<CodeBlock>const answer = 42;</CodeBlock>);

    await clickCopy();

    expect(screen.getByRole("button", { name: "Copy code" })).toBeInTheDocument();
  });

  it("restarts the feedback duration on repeated copies and clears its timer on unmount", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    const { unmount } = render(<CodeBlock>const answer = 42;</CodeBlock>);

    await clickCopy();
    act(() => jest.advanceTimersByTime(1500));
    await clickCopy();
    act(() => jest.advanceTimersByTime(300));
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1499));
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1));
    expect(screen.getByRole("button", { name: "Copy code" })).toBeInTheDocument();

    await clickCopy();
    const timerCount = jest.getTimerCount();
    expect(timerCount).toBeGreaterThan(0);
    unmount();
    expect(jest.getTimerCount()).toBe(timerCount - 1);
  });
});
