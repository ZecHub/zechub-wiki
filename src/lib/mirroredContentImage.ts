import { existsSync } from "node:fs";
import path from "node:path";

const GITHUB_SITE_IMAGE = /^https:\/\/raw\.githubusercontent\.com\/ZecHub\/zechub\/main\/site\/(.+)\.(png|jpe?g)$/i;

// Images that pages link straight from another project's repository, and the copy the site already has.
const OTHER_COPIES: Record<string, string> = {
  "https://raw.githubusercontent.com/akash-network/console/refs/heads/main/apps/deploy-web/public/images/deploy-with-akash-btn.svg":
    "/deploy-with-akash.png",
};

// "…/site/Zcash_Tech/assets/x.png" -> "/content-images/zcash-tech-assets-x.webp", only when that mirrored file exists.
// scripts/mirror-content-images.mjs creates these copies and must use the same naming rule.
export function mirroredContentImage(src?: string): string {
  const url = String(src || "");
  const m = GITHUB_SITE_IMAGE.exec(url);
  if (!m) return OTHER_COPIES[url] ?? "";
  let p = m[1];
  try {
    p = decodeURIComponent(p);
  } catch {
    /* keep the raw path */
  }
  const name = `${p.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webp`;
  return existsSync(path.join(process.cwd(), "public", "content-images", name)) ? `/content-images/${name}` : "";
}
