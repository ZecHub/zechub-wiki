import { DarkModeProvider } from "@/provider/DarkModeProvider";
import { LanguageProvider } from "@/context/LanguageContext";
import { getDictionary } from "@/lib/getDictionary";
import { Metadata } from "next";
import AuroraBackground from "@/components/Background/AuroraBackground";
import { Fraunces, Geist, Geist_Mono, Inter, JetBrains_Mono, Literata } from "next/font/google";
import "./globals.css";
import ColorThemeInit from "@/components/ColorThemeInit";
import InterfaceInit from "@/components/InterfaceInit";
import { InterfaceHost } from "@/components/InterfaceHost";
import TextInterfaceKeys from "@/components/TextInterfaceKeys";
import NavigationWrapper from "@/components/NavigationWrapper";
import SkipToContent from "@/components/SkipToContent";
import MotionProvider from "@/components/MotionProvider";
import { ThemeProvider } from "next-themes";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { routing } from "@/i18n/routing";
import { socialNav } from "@/constants/navigation";
import { ORG_ID, jsonLdScript } from "@/lib/helpers";
import { getMenuTitlesCached } from "@/lib/authAndFetch";
import { searcher } from "@/constants/searcher";
import { buildSearchIndex } from "@/lib/searchIndex";
import { readInterfacePreference } from "@/lib/interfacePreference.server";
import { matchRouteType } from "@/lib/interfaceRoutes";
import { DEFAULT_INTERFACE, type RouteType } from "@/lib/interfaces";
import { ChristmasBackground } from "@/components/Christmas/ChristmasBackground";

const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
// Headings use JetBrains Mono (same choice as the Nym docs); body stays Inter.
const headingFont = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});
// Serif for the Reader interface (src/components/Interfaces). Not preloaded:
// the browser only downloads it once a visitor picks Reader.
const readerFont = Literata({
  subsets: ["latin"],
  variable: "--font-reader",
  display: "swap",
  preload: false,
});
const desktopSans = Geist({
  subsets: ["latin"],
  variable: "--font-desktop-sans",
  display: "swap",
  preload: false,
});
const desktopMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-desktop-mono",
  display: "swap",
  preload: false,
});
const desktopDisplay = Fraunces({
  subsets: ["latin"],
  variable: "--font-desktop-display",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

// Organization structured data (schema.org), emitted once site-wide. `sameAs`
// is sourced from the site's social navigation so it stays in sync with the
// links we actually render (Discord, YouTube, X/Twitter, GitHub).
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORG_ID,
  name: "ZecHub",
  url: "https://zechub.wiki",
  logo: "https://zechub.wiki/zechubLogo.png",
  sameAs: socialNav.map((s) => s.url),
};

// Locales that render right-to-left. Drives the <html dir> attribute so RTL
// languages (e.g. Arabic) lay out correctly.
const RTL_LOCALES = new Set<string>(["ar", "fa"]);

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = (await getDictionary(locale)) as Record<string, any>;
  const title = dict?.meta?.title ?? "ZecHub Wiki";
  const description =
    dict?.meta?.description ?? "An open source education hub for Zcash";
  return {
    title,
    description,
    icons: "/ZecHubBlue.png",
    alternates: {
      types: {
        "application/rss+xml": [
          {
            url: "https://zechub.wiki/rss.xml",
            title: "ZecHub Dashboard Updates",
          },
        ],
      },
    },
  };
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  // Enable static rendering for this locale.
  setRequestLocale(locale);

  // Nonce set by src/proxy.ts for the enforcing CSP. Required on any
  // hand-written <script> once script-src drops 'unsafe-inline'.
  const requestHeaders = await headers();
  // Next exposes headers a proxy adds to the request under this prefix on some
  // paths (rewrites), so read both spellings.
  const nonce =
    requestHeaders.get("x-nonce") ??
    requestHeaders.get("x-middleware-request-x-nonce") ??
    undefined;

  // Preload the locale dictionary on the server so the UI chrome renders in the
  // correct language during SSR (no English flash before client hydration).
  const [initialDictionary, englishTitles, localizedTitles] = await Promise.all(
    [
      getDictionary(locale),
      getMenuTitlesCached("en"),
      locale === "en" ? Promise.resolve({}) : getMenuTitlesCached(locale),
    ],
  );

  const searchItems = buildSearchIndex({
    englishTitles,
    localizedTitles,
    staticEntries: searcher,
  });

  const initialInterface = await readInterfacePreference();
  const pathnameHeader =
    requestHeaders.get("x-pathname") ??
    requestHeaders.get("x-middleware-request-x-pathname") ??
    "";
  const routeTypeHeader =
    requestHeaders.get("x-route-type") ??
    requestHeaders.get("x-middleware-request-x-route-type") ??
    "";
  const routeType: RouteType | "unknown" =
    (routeTypeHeader as RouteType) ||
    (pathnameHeader ? matchRouteType(pathnameHeader) : "unknown");
  const isEmbed = /\/(?:[a-z]{2}\/)?embed(?:\/|$)/.test(pathnameHeader);
  const dict = initialDictionary as Record<string, any>;
  const shellLabels: Record<string, string> = {
    close: dict?.common?.close ?? "Close window",
    minimize: "Minimize window",
    maximize: "Maximize window",
    restore: "Restore window",
    wiki: "ZecHub Wiki",
    myPath: dict?.myPath?.myPath ?? "My Path",
    home: dict?.common?.home ?? "Home",
    start: "Start",
    wallets: dict?.navigation?.wallets ?? "Wallets",
    use: "Use",
    learn: "Learn",
    build: "Build",
    ecosystem: "Ecosystem",
    library: "Library",
    network: "Network",
    donate: dict?.navigation?.donate ?? "Donate",
    contribute: dict?.navigation?.contribute ?? "Contribute",
    settings: "Settings",
    tutorials: dict?.navigation?.tutorials ?? "Tutorials",
    visualizers: dict?.navigation?.visualizer ?? "Visualizers",
    hackathon: "Hackathon",
    ambassadors: "Ambassadors",
    developers: dict?.navigation?.developers ?? "Developers",
    merchantMap: "Merchant map",
    brand: "Brand",
    privacy: "Privacy",
    github: "GitHub",
    search: dict?.common?.search ?? "Search",
    launchpad: "Launchpad",
    pages: "Pages",
  };

  return (
    <html
      lang={locale}
      dir={RTL_LOCALES.has(locale) ? "rtl" : "ltr"}
      data-scroll-behavior="smooth"
      data-interface={
        initialInterface === DEFAULT_INTERFACE ? undefined : initialInterface
      }
      data-route-type={routeType}
      suppressHydrationWarning
    >
      <head>
        {/* Manual RSS link as backup for better feed detection (Brave, Feedly, etc.) */}
        <link
          rel="alternate"
          type="application/rss+xml"
          title="ZecHub Dashboard Updates"
          href="https://zechub.wiki/rss.xml"
        />
        {/* Organization structured data — site-wide, consumed by classic search
            and AI answer engines. Referenced by @id from per-page article JSON-LD. */}
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: jsonLdScript(organizationJsonLd) }}
        />
      </head>
      <body
        className={`px-0 ${inter.className} ${inter.variable} ${headingFont.variable} ${readerFont.variable} ${desktopSans.variable} ${desktopMono.variable} ${desktopDisplay.variable} bg-page dark:bg-surface dark:text-white`}
      >
        <ColorThemeInit />
        <InterfaceInit initialInterface={initialInterface} />
        {/* First focusable element on the page, so keyboard and screen-reader
            users can bypass the header, menus and search (WCAG 2.4.1). Rendered
            here rather than inside the providers so nothing precedes it in the
            tab order. */}
        <SkipToContent
          label={
            (initialDictionary as Record<string, any>)?.common?.skipToContent
          }
        />
        <NextIntlClientProvider>
          <ThemeProvider
            // next-themes injects an inline anti-FOUC <script>; it needs the
            // request nonce once script-src drops 'unsafe-inline', or the
            // enforcing CSP blocks it (wrong-theme flash + a report per load).
            attribute="class"
            nonce={nonce}
            defaultTheme="dark"
            enableSystem={true}
            disableTransitionOnChange={true}
            enableColorScheme={true}
          >
            <AuroraBackground />
            <ChristmasBackground intensity="medium" footerMode="stop" />
            <LanguageProvider
              initialLocale={locale}
              initialDictionary={initialDictionary}
            >
              <DarkModeProvider>
                <MotionProvider>
                  <InterfaceHost
                    locale={locale}
                    initialInterface={initialInterface}
                    routeType={routeType}
                    labels={shellLabels}
                    searchItems={searchItems}
                    isEmbed={isEmbed}
                  >
                    <NavigationWrapper searchItems={searchItems}>
                      {children}
                    </NavigationWrapper>
                  </InterfaceHost>
                </MotionProvider>
              </DarkModeProvider>
            </LanguageProvider>
            <TextInterfaceKeys locale={locale} />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
