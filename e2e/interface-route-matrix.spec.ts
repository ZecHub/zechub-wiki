import { expect, test } from "@playwright/test";
import manifest from "../src/lib/interface-routes.generated.json";

const ROUTE_TYPE = process.env.ROUTE_TYPE;
const rows = ROUTE_TYPE
  ? manifest.routes.filter((route) => route.type === ROUTE_TYPE)
  : [];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test.describe(`interface route matrix ${ROUTE_TYPE ?? "disabled"}`, () => {
  for (const row of rows) {
    test(`${row.type} ${row.url}`, async ({ page, context }) => {
      const baseURL =
        test.info().project.use.baseURL ?? "http://localhost:3000";
      await context.addCookies([
        { name: "zechub-interface", value: "desktop", url: baseURL },
      ]);

      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });

      const redirectTarget = row.target ?? row.url;
      const externalRedirect =
        row.type === "redirect" && /^https?:\/\//.test(redirectTarget);
      if (externalRedirect) {
        await page.route(`${new URL(redirectTarget).origin}/**`, (route) =>
          route.fulfill({
            status: 200,
            contentType: "text/html",
            body: "<!doctype html><title>External redirect</title>",
          }),
        );
      }

      const response = await page.goto(row.url, {
        waitUntil: "domcontentloaded",
      });
      expect(response).not.toBeNull();

      if (
        (row.type === "content" || row.type === "content-section") &&
        response?.status() === 404
      ) {
        test.skip(true, `content source no longer has ${row.url}`);
        return;
      }

      if (row.type === "not-found") {
        expect(response?.status()).toBe(404);
        await expect(page.locator("[data-desktop-shell]")).toBeVisible();
        await expect(page.locator("#main-content")).toBeVisible();
        expect(
          errors.filter(
            (error) => !error.includes("status of 404 (Not Found)"),
          ),
        ).toEqual([]);
        return;
      }

      if (row.type === "redirect") {
        expect(response?.ok()).toBeTruthy();
        await expect(page).toHaveURL(
          new RegExp(`${escapeRegExp(redirectTarget)}/?$`),
        );
        if (!externalRedirect) {
          await expect(page.locator("[data-desktop-shell]")).toBeVisible();
          await expect(page.locator("#main-content")).toBeVisible();
          expect(errors).toEqual([]);
        }
        return;
      }

      if (row.type === "rewrite") {
        expect(response?.ok()).toBeTruthy();
        await expect(page).toHaveURL(
          new RegExp(`${escapeRegExp(row.url)}$`),
        );
        await expect(page.locator("[data-desktop-shell]")).toBeVisible();
        await expect(page.locator("#main-content")).toBeVisible();
        expect(errors).toEqual([]);
        return;
      }

      if (row.shell === "skip") {
        expect(response?.ok()).toBeTruthy();
        await expect(page.locator("[data-desktop-shell]")).toHaveCount(0);
        if (row.type === "route-handler" || row.type === "metadata") {
          const contentType = response?.headers()["content-type"] ?? "";
          expect(contentType).toMatch(
            row.path === "/robots.txt" ? /text\/plain/ : /xml/,
          );
        }
        expect(errors).toEqual([]);
        return;
      }

      expect(response?.ok()).toBeTruthy();
      await expect(page.locator("[data-desktop-shell]")).toBeVisible();
      await expect(page.locator("#main-content")).toBeVisible();
      const content = await page.locator("#main-content").innerText();
      expect(content.trim().length).toBeGreaterThan(0);
      await expect(
        page.locator('iframe[src*="zechub-wiki-workspace"]'),
      ).toHaveCount(0);
      await expect(page).toHaveTitle(/.+/);
      if (!(row.features as string[]).includes("client-heavy")) {
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      }
      const unexpected =
        row.type === "content" || row.type === "content-section"
          ? errors.filter(
              (error) => !error.includes("Content Security Policy directive"),
            )
          : errors;
      expect(unexpected).toEqual([]);
    });
  }
});
