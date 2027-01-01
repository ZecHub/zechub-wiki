import { fireEvent, render, screen } from "@testing-library/react";
import NewsLetter from "../NewsLetter/NewsLetter";
import QRCodeComponent from "../QRComponent/QRCodeComponent";
import { parseZip321Uri } from "@/lib/zip321";
import { TextDecoder, TextEncoder } from "util";

// jsdom does not provide these; the QR code builds its URI with the shared
// ZIP-321 helpers, which encode the memo as UTF-8.
if (typeof globalThis.TextEncoder === "undefined") {
  globalThis.TextEncoder = TextEncoder as typeof globalThis.TextEncoder;
}
if (typeof globalThis.TextDecoder === "undefined") {
  globalThis.TextDecoder = TextDecoder as typeof globalThis.TextDecoder;
}

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));

describe("newsletter QR downloads", () => {
  let toDataURL: jest.SpyInstance;
  let click: jest.SpyInstance;
  let downloads: { href: string; filename: string }[];

  beforeEach(() => {
    downloads = [];
    // Keep the real QR renderer; jsdom does not implement canvas drawing.
    jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      scale: jest.fn(),
      fillRect: jest.fn(),
    } as unknown as CanvasRenderingContext2D);
    toDataURL = jest.spyOn(HTMLCanvasElement.prototype, "toDataURL")
      .mockReturnValue("data:image/png;base64,c3ludGhldGlj");
    click = jest.spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloads.push({ href: this.href, filename: this.download });
      });
  });

  afterEach(() => jest.restoreAllMocks());

  it("keeps SVG rendering for callers that do not request a PNG canvas", () => {
    const { container } = render(<QRCodeComponent memo="synthetic memo" />);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });

  function subscribe() {
    fireEvent.change(screen.getByPlaceholderText("Enter your Zcash Unified Address"), {
      target: { value: "u-synthetic-subscription" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));
  }

  function unsubscribe() {
    fireEvent.click(screen.getByRole("button", { name: "Unsubscribe" }));
    fireEvent.change(screen.getByPlaceholderText("Enter your Unified Address to unsubscribe"), {
      target: { value: "u-synthetic-unsubscribe" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Unsubscribe" }));
  }

  it("downloads the subscription QR as a PNG", () => {
    const { container } = render(<NewsLetter />);
    subscribe();
    fireEvent.click(screen.getByRole("button", { name: "Download QR Code" }));

    expect(downloads).toEqual([{
      href: "data:image/png;base64,c3ludGhldGlj", filename: "subscription_qr.png",
    }]);
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(toDataURL).toHaveBeenCalledWith("image/png");
    expect(toDataURL.mock.contexts[0]).toBe(container.querySelector("canvas"));
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("downloads the unsubscribe QR when no subscription QR exists", () => {
    const { container } = render(<NewsLetter />);
    unsubscribe();
    fireEvent.click(screen.getByRole("button", { name: "Download QR Code" }));

    expect(downloads[0]?.filename).toBe("unsubscribe_qr.png");
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(toDataURL.mock.contexts[0]).toBe(container.querySelector("canvas"));
  });

  it("opens an unsubscribe request for exactly 0.0001 ZEC without an 'undefined' memo (#1246)", () => {
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    const { container } = render(<NewsLetter />);
    unsubscribe();
    fireEvent.click(container.querySelector("canvas")!.parentElement!);

    expect(open).toHaveBeenCalledTimes(1);
    const [request] = parseZip321Uri(open.mock.calls[0][0] as string);
    expect(request.amount).toBe("0.0001");
    expect(request.memo).toBe("e0 f0 | UNSUBSCRIBE | Address: u-synthetic-unsubscribe");
  });

  // The memo a wallet would receive if the reader paid the QR on screen.
  function memoOnScreen(container: HTMLElement) {
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    fireEvent.click(container.querySelector("canvas")!.parentElement!);
    return parseZip321Uri(open.mock.calls.at(-1)![0] as string)[0].memo;
  }

  it("drops the subscription QR when the address changes", () => {
    const { container } = render(<NewsLetter />);
    subscribe();
    fireEvent.change(screen.getByPlaceholderText("Enter your Zcash Unified Address"), {
      target: { value: "u-synthetic-corrected" },
    });

    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("button", { name: "Download QR Code" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));
    expect(memoOnScreen(container))
      .toBe("e0 f0 | Subscription: Ecosystem News | Address: u-synthetic-corrected");
  });

  it("drops the subscription QR when the topic changes", () => {
    const { container } = render(<NewsLetter />);
    subscribe();
    fireEvent.click(screen.getByRole("button", { name: /Network Stats/ }));

    expect(container.querySelector("canvas")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));
    expect(memoOnScreen(container))
      .toBe("e0 f0 | Subscription: Network Stats | Address: u-synthetic-subscription");
  });

  it("drops the unsubscribe QR when its address changes", () => {
    const { container } = render(<NewsLetter />);
    unsubscribe();
    fireEvent.change(screen.getByPlaceholderText("Enter your Unified Address to unsubscribe"), {
      target: { value: "u-synthetic-corrected" },
    });

    expect(container.querySelector("canvas")).toBeNull();
  });

  it("keeps the QR when the choice it was built from is unchanged", () => {
    const { container } = render(<NewsLetter />);
    subscribe();
    fireEvent.click(screen.getByRole("button", { name: /Ecosystem News/ }));
    fireEvent.change(screen.getByPlaceholderText("Enter your Zcash Unified Address"), {
      target: { value: "u-synthetic-subscription " },
    });
    // Editing the unsubscribe form must not touch the subscription QR.
    fireEvent.click(screen.getByRole("button", { name: "Unsubscribe" }));
    fireEvent.change(screen.getByPlaceholderText("Enter your Unified Address to unsubscribe"), {
      target: { value: "u-synthetic-other" },
    });

    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(memoOnScreen(container))
      .toBe("e0 f0 | Subscription: Ecosystem News | Address: u-synthetic-subscription");
  });

  it("exports each matching QR when both are visible and another canvas exists", () => {
    const { container } = render(<><canvas data-testid="unrelated" /><NewsLetter /></>);
    subscribe();
    unsubscribe();
    const canvases = container.querySelectorAll("canvas");
    const buttons = screen.getAllByRole("button", { name: "Download QR Code" });
    fireEvent.click(buttons[1]);
    fireEvent.click(buttons[0]);

    expect(canvases).toHaveLength(3);
    expect(toDataURL.mock.contexts).toEqual([canvases[2], canvases[1]]);
    expect(downloads.map(({ filename }) => filename))
      .toEqual(["unsubscribe_qr.png", "subscription_qr.png"]);
  });
});
