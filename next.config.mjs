import path from "path";
import { fileURLToPath } from "url";
import createMDX from "@next/mdx";
import createNextIntlPlugin from "next-intl/plugin";
import { redirects, rewrites } from "./src/lib/routeConfig.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // next-mdx-remote is loaded natively from node_modules during SSR, so it gets
  // its own copy of React and crashes with "Cannot read properties of null
  // (reading 'useState')". Bundling it with the app shares Next's React.
  transpilePackages: ["next-mdx-remote"],

  // Default is 60s. Several data-heavy pages (/dex, /zechub-tutorials,
  // /using-zcash/centralized-swaps) exceed that under Vercel’s build
  // constraints (especially with unauthenticated GitHub requests).
  staticPageGenerationTimeout: 180,

  allowedDevOrigins: [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    // Add the exact origin from your error, or your LAN IP for phone testing
    // 'http://192.168.1.42:3000',
    // Extra dev hosts (e.g. a Tailscale name) come from .env.local so they stay
    // out of git: DEV_ORIGINS=my-mac.example.ts.net,other-host
    ...(process.env.DEV_ORIGINS ?? "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  ],
  // Images are self-hosted under /content-images/ and public/ (same-origin).
  // The only remote host kept is Wikimedia — a privacy-respecting source we
  // deliberately don't vendor; a few exchange logos load it via next/image.
  // (shields.io badges render as plain <img>, so they need no remotePattern —
  // they're allow-listed in the CSP img-src instead.) Everything else is
  // same-origin, so a stray external <Image> still fails loudly in review.
  images: {
    // 75 is the default; 80 is used by the home gallery.
    qualities: [75, 80],
    remotePatterns: [
      { protocol: "https", hostname: "upload.wikimedia.org", pathname: "/**" },
    ],
  },
  async redirects() {
    return redirects;
  },
  async rewrites() {
    return rewrites;
  },
  async headers() {
    // Baseline security headers (safe to enforce; no rendering change). A full
    // Content-Security-Policy ships alongside them in REPORT-ONLY mode: the
    // browser reports violations (console + /api/csp-report) but blocks nothing,
    // so we can watch a run and close gaps before enforcing. Allow-list notes:
    //   script 'unsafe-inline'      — Next's inline bootstrap/streaming scripts
    //   script 'wasm-unsafe-eval'   — zaddr_wasm_parser + Penumbra WASM modules
    //   style  'unsafe-inline'      — styled-components + pervasive inline styles
    //   img img.shields.io          — live edit/status badges (kept: privacy-
    //                                 respecting + dynamic, never vendored)
    //   img upload.wikimedia.org    — a few exchange logos (kept: privacy-respecting)
    //   img i.ytimg.com             — YouTube thumbnails (Charts) [proxy candidate]
    //   img i.postimg.cc            — images in generated DAO-proposal text
    //   img ipfs.daodao.zone        — DAO logos (plain <img>) [proxy candidate]
    //   img *.basemaps.cartocdn.com — Leaflet map tiles (consent-gated)
    //   connect raw.githubusercontent — Namada params client fetch [proxy candidate]
    //   media  free2z / jsdelivr    — hackathon demo videos (user-initiated)
    //   frame  youtube(-nocookie)   — click-to-load video embeds
    // CAVEATS for the enforce flip:
    //   * frame-ancestors is IGNORED in Report-Only (per CSP spec) — the preview
    //     yields NO signal for it, so validate /embed separately and give /embed
    //     its own enforced policy WITHOUT frame-ancestors 'self'.
    //   * This policy limits EGRESS, not XSS: 'unsafe-inline' (no nonce) + the
    //     unsanitized rehypeRaw markdown pipeline mean injected inline script
    //     still runs. Treat XSS via a sanitizer/nonce as separate follow-up work.
    //   * Preview deploys inject the vercel.live toolbar (violates script/connect/
    //     frame) — monitor a PRODUCTION deploy, or filter those out.
    // Enforcing nonce-based CSP is set in src/proxy.ts.

    const baseline = [
      // Send only the ORIGIN (scheme+host, never the path) to cross-origin
      // destinations, and nothing on an HTTPS->HTTP downgrade. We do NOT use
      // no-referrer: YouTube's embed player refuses to play (PlayabilityStatus
      // ERROR -> "video player configuration error") when it receives no Referer,
      // so no-referrer broke every embedded video site-wide. Origin-only is the
      // right balance here — the origin is already visible to the network via
      // DNS/TLS SNI, while the page path (the sensitive part) is still withheld.
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // Never let a browser MIME-sniff a response into an executable type.
      { key: "X-Content-Type-Options", value: "nosniff" },
      // Disable powerful features the wiki never uses (also opts out of FLoC/Topics).
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
      },
      // On a first http:// visit a hostile network can observe/modify before the
      // HTTPS redirect; HSTS closes that gap. Assumes all subdomains are always
      // HTTPS (verify before relying on includeSubDomains/preload).
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
      // Enforcing nonce-based CSP is set in src/proxy.ts (per-request nonce).
      // Do not also set it here — a static header would override or conflict.
      // Declares the endpoint named by the report-to directive (Reporting API).
      { key: "Reporting-Endpoints", value: 'csp-endpoint="/api/csp-report"' },
    ];
    return [
      { source: "/:path*", headers: baseline },
      {
        // Clickjacking protection everywhere EXCEPT the embeddable widget under
        // /embed (and its locale-prefixed form /xx/embed), which is designed to
        // be framed by third-party sites. CSP frame-ancestors for /embed is
        // handled in src/proxy.ts.
        source: "/((?!(?:[a-z]{2}/)?embed(?:/|$)).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }],
      },
    ];
  },

  // Force correct project root (avoids picking parent package-lock.json)
  turbopack: {
    root: __dirname,
  },
};

const withMDX = createMDX({
  options: {
    mdxExtensions: ["mdx", "md"],
    remarkPlugins: ["remark-gfm"],
    rehypePlugins: ["rehype-prism-plus"],
  },
});

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(withMDX(nextConfig));
