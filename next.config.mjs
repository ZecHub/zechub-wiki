import path from "path";
import { fileURLToPath } from "url";
import createMDX from "@next/mdx";
import createNextIntlPlugin from "next-intl/plugin";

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
    return [
      {
        // Replaced by the Zebra + Zallet guide (the old steps no longer match how Zebra is configured).
        source: "/guides/raspberry-pi-4-zebra-node",
        destination: "/guides/raspberry-pi-4-full-node",
        permanent: false,
      },
      {
        source: "/:locale/guides/raspberry-pi-4-zebra-node",
        destination: "/:locale/guides/raspberry-pi-4-full-node",
        permanent: false,
      },
      {
        // Merged into the Free2Z Live guide.
        source: "/guides/free2z-livestreaming",
        destination: "/guides/free2z-live",
        permanent: true,
      },
      {
        source: "/:locale/guides/free2z-livestreaming",
        destination: "/:locale/guides/free2z-live",
        permanent: true,
      },
      {
        // The card page used to live at the collapsed slug `centralizedswaps`,
        // which differed from the slug the [...slug] catch-all derives from
        // site/Using_Zcash/Centralized_Swaps.md. Both URLs therefore existed:
        // one rendering cards, one rendering the raw markdown, from the same
        // source file.
        //
        // Worse, only the catch-all was locale-aware for CONTENT, so
        // /it/using-zcash/centralizedswaps served English under every locale
        // prefix — a 200 with real content in the wrong language, which nothing
        // reports as an error.
        //
        // The route directory now matches the derived slug, so it shadows the
        // catch-all the way using-zcash/custodial-exchanges always has. This
        // keeps the old URL working for existing links and bookmarks.
        source: "/using-zcash/centralizedswaps",
        destination: "/using-zcash/centralized-swaps",
        permanent: true,
      },
      {
        // Same, with a locale prefix: /it/using-zcash/centralizedswaps.
        source: "/:locale/using-zcash/centralizedswaps",
        destination: "/:locale/using-zcash/centralized-swaps",
        permanent: true,
      },
      {
        source: "/zcash-social-media",
        destination: "/zero-to-zero-knowledge",
        permanent: true,
      },
      {
        source: "/zcash-social-media/:path*",
        destination: "/zero-to-zero-knowledge/:path*",
        permanent: true,
      },
      {
        source: "/:locale/zcash-social-media",
        destination: "/:locale/zero-to-zero-knowledge",
        permanent: true,
      },
      {
        source: "/:locale/zcash-social-media/:path*",
        destination: "/:locale/zero-to-zero-knowledge/:path*",
        permanent: true,
      },
      {
        // The Namada governance page read public/data/namada/, which moved to
        // ZecHub/Namada in Oct 2025, so it only showed HTTP 404 errors. Namada
        // data lives on the Namada site.
        source: "/protocol-parameters",
        destination: "https://namada.zechub.wiki",
        permanent: false,
      },
      {
        source: "/:locale/protocol-parameters",
        destination: "https://namada.zechub.wiki",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/start-here/network-upgrades",
        destination: "/zcash-evolution",
      },
      {
        // Every page advertises https://zechub.wiki/rss.xml (<link
        // rel="alternate">, the feed's own atom:link, the dashboard's RSS
        // button), but the feed route lives under [locale]/ and the proxy
        // matcher skips paths with a dot, so the unprefixed English URL never
        // reached it and answered 404. Serve it from the English route.
        source: "/rss.xml",
        destination: "/en/rss.xml",
      },
      {
        // Raw-markdown endpoint for LLM/crawler discovery: any content page is
        // also served at its `.md` URL. `:path(.*)` greedily captures the whole
        // pre`.md` path (locale prefix included, e.g. "es/using-zcash/x"),
        // backtracking so the literal `\.md` binds to the final suffix; the
        // route handler peels off any leading locale. The strict `\.md$` match
        // never intercepts the static public/ files (/llms.txt, /llms-full.txt,
        // /pdf.worker.min.mjs — none end in `.md`). Plain-array rewrites run
        // after pages + public files, so real static assets always win.
        source: "/:path(.*)\\.md",
        destination: "/api/content-md",
      },
    ];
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

  // Import CSV data as raw text in both bundlers.
  webpack(config) {
    config.module.rules.push({
      test: /\.csv$/,
      type: "asset/source",
    });
    return config;
  },

  // Force correct project root (avoids picking parent package-lock.json)
  turbopack: {
    root: __dirname,
    rules: {
      "*.csv": { type: "text" },
    },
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
