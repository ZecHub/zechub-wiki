// The payment widget loader keeps a module-level promise, so each test loads
// a fresh copy of the module.
const SRC = "https://example.org/zcash-payment-request-widget.embed.v2.js";

function freshLoader() {
  let mod: typeof import("@/app/[locale]/tools/zcash-payment-widget/adapters/helpers");
  jest.isolateModules(() => {
    mod = require("@/app/[locale]/tools/zcash-payment-widget/adapters/helpers");
  });
  return mod!.loadZcashPaymentUriWidget;
}

function scripts() {
  return Array.from(document.querySelectorAll("script")).filter(
    (s) => s.src === SRC,
  );
}

afterEach(() => {
  document.body.innerHTML = "";
  delete (window as any).renderZcashButton;
});

describe("Zcash payment widget loader", () => {
  it("retries after a failed load instead of returning the cached failure", async () => {
    const load = freshLoader();

    const first = load(SRC);
    scripts()[0].dispatchEvent(new Event("error"));
    await expect(first).rejects.toBeTruthy();

    const second = load(SRC);
    const tags = scripts();
    tags[tags.length - 1].dispatchEvent(new Event("load"));
    await expect(second).resolves.toBeUndefined();
    // The failed tag was removed; only the retried one is left.
    expect(scripts()).toHaveLength(1);
  });

  it("reuses a script tag that is already on the page", async () => {
    const tag = document.createElement("script");
    tag.src = SRC;
    document.body.appendChild(tag);

    const load = freshLoader();
    const pending = load(SRC);
    expect(scripts()).toHaveLength(1);
    tag.dispatchEvent(new Event("load"));
    await expect(pending).resolves.toBeUndefined();
  });
});
