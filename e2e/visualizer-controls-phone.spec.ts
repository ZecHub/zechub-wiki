import { expect, test } from "@playwright/test";

// The visualizer controls sit in a card that hides whatever doesn't fit. When
// the bar is wider than the card, Next and Play are cut off and a reader can't
// get past the first step. toBeInViewport measures what is really visible;
// click() alone would scroll the hidden part into place and pass anyway.
const BASE = process.env.VISUALIZER_BASE_URL || "http://localhost:3000";

for (const { name, path, width } of [
  { name: "a small phone", path: "/visualizer", width: 360 },
  { name: "a phone in Arabic", path: "/ar/visualizer", width: 390 },
  { name: "a tablet", path: "/visualizer", width: 768 },
]) {
  test(`every step can be reached on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${BASE}${path}?module=governance`);

    // Restart always fits. Scrolling to Next would push the hidden part into view.
    await page
      .getByRole("button", { name: "Restart visualizer" })
      .scrollIntoViewIfNeeded();
    for (const control of [
      "Restart visualizer",
      "Previous step",
      "Next step",
      "Play visualizer",
    ]) {
      await expect(page.getByRole("button", { name: control })).toBeInViewport({
        ratio: 1,
      });
    }

    await page.getByRole("button", { name: "Next step" }).click();
    await expect(page.getByText(/^2 \/ \d+$/)).toBeInViewport({ ratio: 1 });
  });
}
