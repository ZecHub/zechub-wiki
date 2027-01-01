import fs from "fs";
import path from "path";
import { TextDecoder, TextEncoder } from "util";

if (typeof globalThis.TextEncoder === "undefined") {
  globalThis.TextEncoder = TextEncoder as typeof globalThis.TextEncoder;
}
if (typeof globalThis.TextDecoder === "undefined") {
  globalThis.TextDecoder = TextDecoder as typeof globalThis.TextDecoder;
}
if (typeof globalThis.btoa === "undefined") {
  globalThis.btoa = (data: string) =>
    Buffer.from(data, "binary").toString("base64");
}
if (typeof globalThis.atob === "undefined") {
  globalThis.atob = (data: string) =>
    Buffer.from(data, "base64").toString("binary");
}

const EMBED_SCRIPT_PATH = path.join(
  process.cwd(),
  "public",
  "zcash-payment-request-widget.embed.v2.js",
);

type WidgetInstance = {
  open: () => void;
  close: () => void;
  destroy: () => void;
};

type RenderFn = (
  selector: string,
  opts: Record<string, unknown>,
) => Promise<WidgetInstance | null | undefined>;

const ADDRESS = "t1VpMigELggqi6TBghQNehqspAcBBDYvRQC";
const flush = () => new Promise((r) => setTimeout(r, 0));

function renderZcashButton(): RenderFn {
  return (window as unknown as { renderZcashButton: RenderFn })
    .renderZcashButton;
}

describe("zcash-payment-request-widget.embed.v2.js shorten error handling and disabled cleanup", () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    const source = fs.readFileSync(EMBED_SCRIPT_PATH, "utf8");
    new Function(source)();
  });

  beforeEach(() => {
    document.body.innerHTML = '<div id="target"></div>';
    (global as unknown as { fetch: unknown }).fetch = jest.fn();
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("shows Retry and does not append an undefined short URL field on HTTP error", async () => {
    (global as unknown as { fetch: jest.Mock }).fetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "Database unavailable" }),
    });

    const inst = await renderZcashButton()("#target", {
      address: ADDRESS,
      amount: 1,
      zecUsdRate: 40,
      apiBase: "https://zechub.wiki/api",
    });
    expect(inst).toBeTruthy();

    inst!.open();
    const overlay = document.querySelector<HTMLElement>(".zwg-overlay")!;
    const shortBtn = overlay.querySelector<HTMLButtonElement>(".zwg-short")!;

    shortBtn.click();
    await flush();
    await flush();

    expect(shortBtn.disabled).toBe(false);
    expect(shortBtn.textContent).toContain("Retry");
    expect(shortBtn.textContent).not.toContain("Done");
    expect(overlay.querySelectorAll(".zwg-fld-inp")).toHaveLength(1);
    inst!.destroy();
  });

  it("rejects a 200 response that omits shortUrl instead of rendering undefined", async () => {
    (global as unknown as { fetch: jest.Mock }).fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ error: "Invalid URI" }),
    });

    const inst = await renderZcashButton()("#target", {
      address: ADDRESS,
      amount: 1,
      zecUsdRate: 40,
      apiBase: "https://zechub.wiki/api",
    });
    inst!.open();

    const overlay = document.querySelector<HTMLElement>(".zwg-overlay")!;
    const shortBtn = overlay.querySelector<HTMLButtonElement>(".zwg-short")!;

    shortBtn.click();
    await flush();
    await flush();

    expect(shortBtn.disabled).toBe(false);
    expect(shortBtn.textContent).toContain("Retry");
    expect(overlay.querySelectorAll(".zwg-fld-inp")).toHaveLength(1);
    inst!.destroy();
  });

  it("marks disabled buttons natively disabled and returns a destroy handle that removes them", async () => {
    const inst = await renderZcashButton()("#target", {
      address: ADDRESS,
      amount: 1,
      zecUsdRate: 40,
      apiBase: "https://zechub.wiki/api",
      disabled: true,
    });

    const btn = document.querySelector<HTMLButtonElement>("#target .zwg-btn");
    expect(btn).not.toBeNull();
    expect(btn!.disabled).toBe(true);
    expect(inst).toBeDefined();
    expect(typeof inst?.destroy).toBe("function");

    inst!.destroy();
    expect(document.querySelector("#target .zwg-btn")).toBeNull();
  });
});
