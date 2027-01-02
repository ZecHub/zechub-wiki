import { expect, type Page, test } from "@playwright/test";
import arabic from "../dictionaries/ar.json";
import german from "../dictionaries/de.json";
import english from "../dictionaries/en.json";
import russian from "../dictionaries/ru.json";

// The practice wallet. What the exercises ask for and how they judge an answer
// is unit tested in src/lib/practice and src/components/Practice; this checks
// what only a browser can show: that playing sends nothing, that the page works
// from the keyboard and fits a small phone, and what the server sends.

const copy = english.practice;
const wallet = (page: Page) => page.locator('section[aria-labelledby="practice-title"]');
const button = (page: Page, name: string) => wallet(page).getByRole("button", { name, exact: true });
const solved = (page: Page) => wallet(page).getByRole("heading", { name: copy.outcome.solved });

// No gliding to the next step: a press on a button that still moves can miss it.
test.use({ reducedMotion: "reduce" });

/** Opens an exercise. Only React knows which one, so its title says that the buttons work. */
async function open(page: Page, exercise: "shield" | "friend" | "shop" | "migrate", prefix = "", practice: Pick<typeof copy, "exercises"> = copy) {
  await page.goto(`${prefix}/practice#${exercise}`, { waitUntil: "domcontentloaded" });
  await expect(wallet(page).getByRole("heading", { level: 2 })).toHaveText(practice.exercises[exercise].title);
}

/** What is too wide for a small phone: the page itself, or the words in a button or a line. */
function tooWide(page: Page) {
  return wallet(page).evaluate((section) => {
    const found = document.documentElement.scrollWidth > innerWidth ? ["the page"] : [];
    for (const box of section.querySelectorAll("button, p, dt, dd")) {
      const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth } = getComputedStyle(box);
      const frame = [paddingLeft, paddingRight, borderLeftWidth, borderRightWidth].reduce((sum, side) => sum + parseFloat(side), 0);
      const words = document.createRange();
      words.selectNodeContents(box);
      if (words.getBoundingClientRect().width > box.getBoundingClientRect().width - frame + 1) found.push(box.textContent ?? "");
    }
    return found;
  });
}

test("solving an exercise sends nothing", async ({ page }) => {
  let sent: { url: string; from: string; at: number }[] = [];
  page.on("request", (request) =>
    sent.push({ url: new URL(request.url()).pathname, from: request.headers().referer ?? "", at: Date.now() }),
  );
  await open(page, "shield");
  // The menu loads the pages it links to, sometimes late. That has to be over.
  await expect.poll(() => Date.now() - sent[sent.length - 1].at, { timeout: 20_000 }).toBeGreaterThan(1000);
  sent = [];
  // The footer does the same whenever it scrolls into view.
  const footer = await page.locator("footer a").evaluateAll((links) => links.map((link) => new URL((link as HTMLAnchorElement).href).pathname));

  await button(page, copy.actions.shield).click();
  await button(page, copy.review.confirm).click();
  await button(page, copy.wait.skip).click();
  await expect(solved(page)).toBeInViewport();
  await wallet(page).getByRole("link", { name: copy.exercises.shield.more }).hover();
  await button(page, copy.outcome.next).click();
  await expect(page).toHaveURL(/\/practice#friend$/);
  await expect(wallet(page).getByRole("heading", { level: 2, name: copy.exercises.friend.title })).toBeFocused();
  await page.waitForTimeout(500);
  // Chrome asks for the site's icon again after a change of address, and says
  // where it is. That may name the page, but not the exercise.
  expect(sent.filter(({ url }) => url !== "/ZecHubBlue.png" && !footer.includes(url))).toEqual([]);
  for (const { from } of sent) expect(from).toMatch(/\/practice$/);
  expect(await page.evaluate(() => localStorage.getItem("zechub-practice-v1"))).toBeNull();
});

test("a payment can be made with the keyboard alone", async ({ page }) => {
  await open(page, "shop");
  const press = async (name: string) => {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      if (await button(page, name).evaluate((element) => element === document.activeElement).catch(() => false)) break;
    }
    await expect(button(page, name)).toBeFocused();
    await page.keyboard.press("Enter");
  };
  await button(page, copy.hint).focus();
  await press(copy.actions.pay);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel(copy.pay.amount)).toBeFocused();
  await page.keyboard.type("0.25");
  await page.keyboard.press("Enter");
  await press(copy.review.confirm);
  await press(copy.wait.skip);
  await expect(solved(page)).toBeVisible();
});

test("Windows' high contrast mode hides nothing", async ({ page }) => {
  // It draws no fills and no shadows, and puts a dark or light bar behind words.
  await open(page, "friend");
  await page.emulateMedia({ forcedColors: "active" });
  await button(page, copy.actions.shield).focus();
  await page.keyboard.press("Tab");
  await expect(button(page, copy.actions.pay)).toBeFocused();
  await expect(button(page, copy.actions.pay)).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(button(page, copy.pay.review)).toHaveCSS("border-top-width", "1px");
  const source = wallet(page).getByRole("radio", { name: copy.pay.fromPublic });
  await expect(source).toHaveCSS("appearance", "auto");
  await expect(page.getByLabel(copy.list.keep)).toHaveCSS("appearance", "auto");
  await page.getByLabel(copy.pay.amount).fill("2");
  await page.getByLabel(copy.pay.message).selectOption("trip");
  await source.check();
  // The site paints its own dot over the browser's, and here it would take the colour of the page.
  expect(await source.evaluate((element) => getComputedStyle(element, "::before").content)).toBe("none");
  await button(page, copy.pay.review).click();
  await expect(wallet(page).locator("mark").first()).toHaveCSS("forced-color-adjust", "none");
  // While the marker moves in, its words would be black on black.
  await button(page, copy.review.anyway).click();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(wallet(page).locator(".practice-new mark").first()).toHaveCSS("animation-name", "none");
});

for (const [language, prefix, { practice }] of [
  ["English", "", english],
  ["German", "/de", german],
  ["Russian", "/ru", russian],
  ["Arabic", "/ar", arabic],
] as const) {
  test(`every step fits a small phone in ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, "migrate", prefix, practice);
    expect(await tooWide(page)).toEqual([]);
    await button(page, practice.actions.move).click();
    await wallet(page).getByRole("radio", { name: practice.move.pieces }).check();
    expect(await tooWide(page)).toEqual([]);
    await button(page, practice.pay.review).click();
    await expect(wallet(page).getByText(practice.review.asksPieces)).toBeVisible();
    expect(await tooWide(page)).toEqual([]);
    await button(page, practice.review.confirm).click();
    await button(page, practice.wait.skip).click();
    await expect(wallet(page).getByRole("heading", { name: practice.outcome.solved })).toBeInViewport();
    expect(await tooWide(page)).toEqual([]);
  });
}

test("the longest balance fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, "friend");
  await button(page, copy.actions.pay).click();
  await page.getByLabel(copy.pay.amount).fill("2");
  await page.getByLabel(copy.pay.message).selectOption("trip");
  await wallet(page).getByRole("radio", { name: copy.pay.fromPrivate }).check();
  await button(page, copy.pay.review).click();
  await button(page, copy.review.confirm).click();
  await button(page, copy.wait.skip).click();
  await expect(solved(page)).toBeVisible();
  await expect(wallet(page).getByText("12.99998 ZEC").first()).toBeVisible();
  expect(await tooWide(page)).toEqual([]);
});

test("the site's snow falls behind the wallet", async ({ page }) => {
  // In front of it, a flake between two digits looks like a decimal point.
  await open(page, "friend");
  const balance = wallet(page).getByText("15 ZEC", { exact: true });
  await balance.scrollIntoViewIfNeeded();
  const onTop = await balance.evaluate((element) => {
    // Clicks go through the snow, so without this the browser wouldn't mention it.
    for (const canvas of document.querySelectorAll("canvas")) canvas.style.pointerEvents = "auto";
    const { x, y, width, height } = element.getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2)?.outerHTML;
  });
  expect(onTop).toContain("15 ZEC");
});

test("a link to an exercise doesn't show another one first", async ({ page }) => {
  // Without its scripts the page stays the way it came from the server.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  const first = wallet(page).getByRole("heading", { name: copy.exercises.receive.title });
  await page.goto("/practice#shop");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(first).toBeHidden();
  await page.goto("/practice");
  await expect(first).toBeVisible();
});

test("only this page carries the texts of the exercises", async ({ request }) => {
  const [here, home] = await Promise.all(
    ["/practice", "/"].map(async (path) => (await request.get(path)).text()),
  );
  const text = copy.exercises.scam.solved;
  expect(here).toContain(text);
  expect(home).not.toContain(text);
});

test("a link to the page shows a picture of its own", async ({ request }) => {
  const html = await (await request.get("/practice")).text();
  const picture = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? "";
  expect(picture).toContain("practice");
  expect((await request.get(new URL(picture).pathname)).headers()["content-type"]).toBe("image/png");
});
