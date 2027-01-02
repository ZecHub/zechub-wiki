import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AddressSpecimen } from "./AddressSpecimen";

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

beforeEach(() => jest.useFakeTimers());

afterEach(() => {
  cleanup();
  jest.clearAllTimers();
  jest.useRealTimers();
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

function setClipboard(writeText: jest.Mock) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
}

async function clickCopy() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /copy address|address copied/i }));
  });
}

describe("AddressSpecimen clipboard feedback", () => {
  it("shows copied feedback after a successful clipboard write", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    render(<AddressSpecimen address="u1-example" label="Unified address" />);

    await clickCopy();

    expect(writeText).toHaveBeenCalledWith("u1-example");
    expect(screen.getByRole("button", { name: "Address copied" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "QR code for the Unified Address example address" })).toBeInTheDocument();
  });

  it("does not show copied feedback when clipboard writing fails", async () => {
    const writeText = jest.fn().mockRejectedValue(new Error("Permission denied"));
    setClipboard(writeText);
    render(<AddressSpecimen address="u1-example" label="Unified address" />);

    await clickCopy();

    expect(screen.getByRole("button", { name: "Copy address" })).toBeInTheDocument();
  });

  it("restarts feedback after repeated copies and clears its timer on unmount", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    const { unmount } = render(<AddressSpecimen address="u1-example" label="Unified address" />);

    await clickCopy();
    act(() => jest.advanceTimersByTime(1000));
    await clickCopy();
    act(() => jest.advanceTimersByTime(500));
    expect(screen.getByRole("button", { name: "Address copied" })).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(999));
    expect(screen.getByRole("button", { name: "Address copied" })).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1));
    expect(screen.getByRole("button", { name: "Copy address" })).toBeInTheDocument();

    await clickCopy();
    const timerCount = jest.getTimerCount();
    expect(timerCount).toBeGreaterThan(0);
    unmount();
    expect(jest.getTimerCount()).toBe(timerCount - 1);
  });
});
