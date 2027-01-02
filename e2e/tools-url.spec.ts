import { expect, Page, test } from "@playwright/test";

// Guards the addressable-tool URLs on /tools: every tool has to be reachable by
// link, survive a refresh, and move with Back/Forward. Needs a server running
// (`yarn dev`, or `yarn build && yarn start`).
const BASE = process.env.TOOLS_BASE_URL || "http://localhost:3000";

const heading = (page: Page) => page.locator("h2").first();
const tab = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

// The tab bar only responds once React has hydrated, so retry the click until
// the URL actually changes rather than racing the first paint.
async function clickTab(page: Page, name: string, slug: string) {
  await expect(async () => {
    await tab(page, name).click();
    await expect(page).toHaveURL(new RegExp(`\\?tool=${slug}$`));
  }).toPass({ timeout: 30_000 });
}

test("a tool can be linked to directly", async ({ page }) => {
  test.setTimeout(60_000);

  await page.goto(`${BASE}/tools?tool=address-decoder`);
  await expect(heading(page)).toHaveText("Address Decoder");

  await page.goto(`${BASE}/tools?tool=payment-request`);
  await expect(heading(page)).toHaveText("Payment Request Builder");

  await page.goto(`${BASE}/tools?tool=rpc-migration`);
  await expect(heading(page)).toHaveText("Z3 RPC Migration Lookup");

  await page.goto(`${BASE}/fr/tools?tool=raw-tx-decoder`, { waitUntil: "domcontentloaded" });
  await expect(heading(page)).toHaveText("Decode Raw Transaction");

  await page.goto(`${BASE}/fr/tools?tool=memo-decryptor`, { waitUntil: "domcontentloaded" });
  await expect(heading(page)).toHaveText("Decrypt Shielded Memo");
  await expect(page.locator("label[for='memo-viewing-key']")).toHaveText(
    "Clé complète de visualisation unifiée (UFVK)",
  );
  await expect(page.locator("#memo-viewing-key")).toBeVisible();
  const frenchMemoPrivacyNotice = page.locator("form > div").first();
  await expect(frenchMemoPrivacyNotice).toContainText("service externe ZecBlock");
  await expect(frenchMemoPrivacyNotice).toContainText("recherche par ID est limitée au mainnet");

  await page.goto(`${BASE}/fr/tools?tool=raw-tx-decoder`);
  await expect(page.locator("#raw-zcash-transaction")).toBeVisible();
  await expect(page.locator("div.space-y-5 > div").first()).toContainText(
    "L’hexadécimal de la transaction n’est pas envoyé à un serveur",
  );
  const rawTransactionInput = page.locator("#raw-zcash-transaction");
  const decodeButton = page.getByRole("button", { name: "Décoder la transaction" });
  await expect(async () => {
    await rawTransactionInput.fill("not-hex");
    await expect(decodeButton).toBeEnabled();
  }).toPass({ timeout: 20_000 });
  await decodeButton.click();
  await expect(page.locator("p[role='alert']")).toHaveText("Saisissez une transaction hexadécimale valide.");

  await page.goto(`${BASE}/de/tools?tool=memo-decryptor`, { waitUntil: "domcontentloaded" });
  await expect(page.locator("label[for='memo-viewing-key']")).toHaveText(
    "Unified Full Viewing Key (UFVK)",
  );
  await expect(page.locator("#memo-viewing-key")).toBeVisible();
  await expect(page.locator("form > div").first()).toContainText("external ZecBlock service");
});

test("picking a tool puts its slug in the url", async ({ page }) => {
  await page.goto(`${BASE}/tools`);
  await expect(heading(page)).toHaveText("ZEC ↔ Zats");

  await clickTab(page, "Payment Request", "payment-request");
  // Heading may be the tool name or a variant; wait for URL then check
  await expect(page).toHaveURL(/tool=payment-request/);
  await expect(heading(page)).toBeVisible();
});

test("a refresh stays on the same tool", async ({ page }) => {
  await page.goto(`${BASE}/tools`);
  await clickTab(page, "Address Decoder", "address-decoder");

  await page.reload();
  await expect(heading(page)).toHaveText("Address Decoder");
});

test("back and forward walk through the tools", async ({ page }) => {
  await page.goto(`${BASE}/tools`);
  await clickTab(page, "Payment Request", "payment-request");
  await clickTab(page, "Address Decoder", "address-decoder");

  await page.goBack();
  await expect(heading(page)).toHaveText("Payment Request Builder");
  await page.goBack();
  await expect(heading(page)).toHaveText("ZEC ↔ Zats");
  await page.goForward();
  await expect(heading(page)).toHaveText("Payment Request Builder");
});

test("the fee calculator can be linked to and prices a payment", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=fee-calculator`);
  await expect(heading(page)).toHaveText("Fee Calculator");

  // Orchard to Orchard: two padded Actions, 2,000 zats at ZIP 2009's rate.
  await expect(page.getByTestId("fee-zats")).toHaveText("2,000");
  await page.getByLabel("5,000 zats").check();
  await expect(page.getByTestId("fee-zats")).toHaveText("10,000");

  await page.getByLabel("Recipient in").selectOption("sapling");
  await expect(page.getByTestId("fee-zats")).toHaveText("20,000");
});

const inspector = (page: Page) =>
  page.getByRole("dialog", { name: "Viewing Key Inspector" });

test("the viewing key inspector link opens its modal and decodes an example", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=viewing-key`);
  await expect(heading(page)).toHaveText("Viewing Key Inspector");
  await expect(inspector(page)).toBeVisible();

  await expect(async () => {
    await inspector(page).getByRole("button", { name: "Try an example" }).click();
    await expect(inspector(page).getByText("Unified Full Viewing Key")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
});

test("a long viewing key never scrolls the page sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/tools?tool=viewing-key`);

  // A real UFVK, then an unbroken 1,200-character string (decoding fails, but it must still wrap).
  for (const key of [null, "uview1" + "q".repeat(1200)]) {
    await expect(async () => {
      if (key === null) await inspector(page).getByRole("button", { name: "Try an example" }).click();
      else await inspector(page).getByLabel("Viewing Key", { exact: true }).fill(key);
      await expect(
        key === null
          ? inspector(page).getByText("Unified Full Viewing Key")
          : inspector(page).getByRole("button", { name: "Clear", exact: true }),
      ).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });

    const box = await inspector(page).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("Escape closes the viewing key inspector and the button reopens it", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=viewing-key`);
  await expect(inspector(page)).toBeVisible();

  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(inspector(page)).toBeHidden({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  const open = page.getByRole("button", { name: "Open the inspector" });
  await expect(open).toBeFocused();
  await expect(page).toHaveURL(/\?tool=viewing-key$/);

  await open.click();
  await expect(inspector(page)).toBeVisible();
  await expect(inspector(page)).toBeFocused();
});

test("an unknown slug falls back to the first tool", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=not-a-real-tool`);
  await expect(heading(page)).toHaveText("ZEC ↔ Zats");
});

test("the locale prefix survives a tool switch", async ({ page }) => {
  await page.goto(`${BASE}/es/tools`);
  await clickTab(page, "Address Decoder", "address-decoder");
  await expect(page).toHaveURL(`${BASE}/es/tools?tool=address-decoder`);
});

test("the legacy Get Paid URL opens Get Paid mode inside Payment Request", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=get-paid`, { waitUntil: "domcontentloaded" });
  await expect(heading(page)).toHaveText("Payment Request Builder");
  await expect(
    page.getByRole("group", { name: "Payment request mode" }).getByRole("button", { name: "Get Paid" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#get-paid-tab-request")).toHaveAttribute("aria-selected", "true");
  await expect(async () => {
    await page.locator("#get-paid-tab-invoice").click();
    await expect(page.locator("#get-paid-tab-invoice")).toHaveAttribute("aria-selected", "true");
  }).toPass({ timeout: 30_000 });
  await expect(page.locator("#get-paid-title")).toBeVisible();
});

test("Payment Request defaults to Advanced and can switch to Get Paid", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=payment-request`, { waitUntil: "domcontentloaded" });
  const modes = page.getByRole("group", { name: "Payment request mode" });
  await expect(modes.getByRole("button", { name: "Advanced" })).toHaveAttribute("aria-pressed", "true");
  await expect(async () => {
    await modes.getByRole("button", { name: "Get Paid" }).click();
    await expect(modes.getByRole("button", { name: "Get Paid" })).toHaveAttribute("aria-pressed", "true");
  }).toPass({ timeout: 30_000 });
  await expect(page.locator("#get-paid-tab-request")).toBeVisible();
});

test("the URI inspector reads a payment link from the url", async ({ page }) => {
  const uri =
    "zcash:?address=tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU&amount=123.456&address.1=ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez&amount.1=0.789";
  await page.goto(`${BASE}/tools?tool=uri-inspector&uri=${encodeURIComponent(uri)}`);
  await expect(heading(page)).toHaveText("Payment URI Inspector");
  await expect(page.getByTestId("zip321-status")).toHaveText("Valid ZIP 321 request");
  await expect(page.getByTestId("zip321-payment")).toHaveCount(2);
  await expect(page.getByText("total 124.245 ZEC")).toBeVisible();
});

test("the URI inspector names every problem in a broken link", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=uri-inspector`);
  const box = page.getByLabel("Payment URI");
  await expect(async () => {
    await box.fill("zcash:tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU?amount=1,5&memo=SGk");
    await expect(page.getByTestId("zip321-status")).toHaveText("Invalid: 2 problems");
  }).toPass({ timeout: 30_000 });
  await expect(page.getByText(/uses a comma/)).toBeVisible();
  await expect(page.getByText(/transparent address, which cannot carry one/)).toBeVisible();
});

test("the RPC migration lookup filters methods and checks a pasted snippet", async ({ page }) => {
  await page.goto(`${BASE}/tools?tool=rpc-migration`);
  await expect(heading(page)).toHaveText("Z3 RPC Migration Lookup");

  const search = page.getByLabel("Search RPC method, hook, or category");
  await expect(async () => {
    await search.fill("getblock");
    await expect(page.getByTestId("rpc-migration-entry").first()).toContainText("getblock");
  }).toPass({ timeout: 20_000 });
  await expect(page.getByTestId("rpc-migration-entry").first()).toContainText(
    "Zebra rejects boolean verbosity",
  );

  await page.getByRole("button", { name: "Check a script or zcash.conf snippet" }).click();
  await page.getByRole("button", { name: "Try an example" }).click();
  await expect(page.getByTestId("rpc-scan-summary")).toContainText("Found 6 legacy references");
});
