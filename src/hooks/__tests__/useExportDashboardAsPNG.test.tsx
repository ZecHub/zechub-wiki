import { act, renderHook } from "@testing-library/react";
import html2canvas from "html2canvas";
import useExportDashboardAsPNG, { PoolsType } from "../useExportDashboardAsPNG";

jest.mock("html2canvas", () => jest.fn());

const mockHtml2canvas = html2canvas as jest.MockedFunction<typeof html2canvas>;

describe("useExportDashboardAsPNG", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, "log").mockImplementation(() => undefined);
    mockHtml2canvas.mockResolvedValue({
      toDataURL: jest.fn(() => "data:image/png;base64,test"),
    } as unknown as HTMLCanvasElement);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("exports the selected chart as a PNG", async () => {
    const { result } = renderHook(() => useExportDashboardAsPNG());
    const chart = document.createElement("div");
    Object.defineProperties(chart, {
      offsetWidth: { value: 640 },
      offsetHeight: { value: 480 },
    });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    Object.defineProperty(result.current.divChartRef, "current", {
      value: chart,
      writable: true,
    });

    const exportPromise = result.current.handleSaveToPng(PoolsType.sprout);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(350);
      await exportPromise;
    });

    expect(mockHtml2canvas).toHaveBeenCalledWith(
      chart,
      expect.objectContaining({ width: 640, height: 480, scale: 3 }),
    );
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("keeps legend colors and converts only the ones html2canvas can't parse", async () => {
    const { result } = renderHook(() => useExportDashboardAsPNG());
    jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    // jsdom has no canvas: paint every converted color as the same blue.
    const context = {
      clearRect: jest.fn(),
      fillRect: jest.fn(),
      getImageData: () => ({ data: [43, 127, 255, 255] }),
    };
    jest
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(context as unknown as null);
    Object.defineProperty(result.current.divChartRef, "current", {
      value: document.createElement("div"),
      writable: true,
    });

    const exportPromise = result.current.handleSaveToPng("lockbox");
    await act(async () => {
      await jest.advanceTimersByTimeAsync(350);
      await exportPromise;
    });

    const chart = document.createElement("div");
    chart.innerHTML = `
      <span id="legend" style="background-color: #ef4444"></span>
      <div id="progress"></div>`;
    document.body.appendChild(chart);
    const legend = chart.querySelector<HTMLElement>("#legend")!;
    const progress = chart.querySelector<HTMLElement>("#progress")!;
    // jsdom drops lab() values, so report one the way Chrome does.
    const computedStyle = window.getComputedStyle;
    jest.spyOn(window, "getComputedStyle").mockImplementation((element) => {
      const style = computedStyle(element);
      if (element !== progress || progress.style.backgroundColor) return style;
      return {
        getPropertyValue: (property: string) =>
          property === "background-color"
            ? "lab(54.1736 13.3369 -74.6839)"
            : style.getPropertyValue(property),
      } as CSSStyleDeclaration;
    });

    mockHtml2canvas.mock.lastCall![1]!.onclone!(document, chart);

    // No blanket stylesheet that would paint over every inline color.
    expect(document.querySelector("style")).toBeNull();
    expect(getComputedStyle(legend).backgroundColor).toBe("rgb(239, 68, 68)");
    expect(getComputedStyle(progress).backgroundColor).toBe("rgb(43, 127, 255)");
    chart.remove();
  });
});
