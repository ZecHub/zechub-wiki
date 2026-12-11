"use client";
import { useSyncExternalStore,  useMemo,  useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { usePathname, Link } from "@/i18n/navigation";
import { DarkModeContext } from "@/context/DarkModeContext";
import { useContext } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { Button } from "@/components/UI/button";
import { exploreMenu } from "@/constants/explore-menu";
import Image from "next/image";
import { Menu } from "lucide-react";

export default function FloatingExplore() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || "";
  const { t } = useLanguage();
  // Localize an explore-menu label (dictionary keyed by the English label),
  // falling back to the English label itself.
  const tx = (label: string): string => t?.exploreMenu?.[label] ?? label;
  const { dark } = useContext(DarkModeContext) || { dark: false };
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const [isMobile, setIsMobile] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const folder = dark ? "dark" : "light";

  const iconMap: Record<string, string> = useMemo(() => ({
    "Full Explore": `/explore/${folder}/what-is-zcash.png`,
    "Start Here": `/explore/${folder}/start-here.png`,
    Tutorials: `/explore/${folder}/tutorials.png`,
    "Using Zcash": `/explore/${folder}/using-zcash.png`,
    Guides: `/explore/${folder}/guides.png`,
    "Zcash Tech": `/explore/${folder}/zcash-tech.png`,
    "Zcash Organizations": `/explore/${folder}/zcash-organizations.png`,
    "Zcash Community": `/explore/${folder}/zcash-community.png`,
    "ZKAV Club": `/explore/${folder}/zkav-club.png`,
    "Privacy Tools": `/explore/${folder}/privacy-tools.png`,
    Research: `/explore/${folder}/research.png`,
    "Glossary & FAQs": `/explore/${folder}/glossary-faq.png`,
    Contribute: `/explore/${folder}/contribute.png`,
  }), [folder]);


  //Preload Icons for performance
  useEffect(() => {
    const iconsToPreload = Object.values(iconMap);
    iconsToPreload.forEach((src) => {
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.href = src;
      document.head.appendChild(link);
    });
  }, [folder, iconMap]); // re-preload if theme changes

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Closing removes the focused link; send focus back to the button that opened the menu.
      if (menuRef.current?.contains(document.activeElement)) openerRef.current?.focus();
      setOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const deepLinkMap: Record<string, string> = {
    "Start Here": "/start-here/new-user-guide#content",
    Tutorials: "https://youtube.com/@zechub",
    "Using Zcash": "/using-zcash/buying-zec#content",
    Guides: "/guides/nym-vpn#content",
    "Zcash Tech": "/zcash-tech/crosslink-protocol#content",
    "Zcash Organizations": "/zcash-organizations/zcash-foundation#content",
    "Zcash Community": "/zcash-community/community-links#content",
    "ZKAV Club": "https://zkav.club/",
    "Privacy Tools": "/privacy-tools/2fa-hardware-devices#content",
    Research: "/research",
    "Glossary & FAQs": "/glossary-and-faqs/zcash-library#content",
    Contribute: "/contribute/help-build-zechub#content",
  };

  const handleLinkClick = () => {
    setOpen(false);
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 80);
  };

  // All hooks must stay above these early returns.
  if (pathname === "/explore") return null;
  if (!mounted) return null;

  return createPortal(
    <>
      {open && (
        <div
          className="fixed inset-0 z-[60] cursor-pointer"
          onClick={() => setOpen(false)}
        />
      )}

      <div
        className="fixed bottom-4 right-4 z-[61] imd:bottom-15 imd:right-8"
        onMouseLeave={() => {
          if (!isMobile) {
            timeoutRef.current = setTimeout(() => setOpen(false), 150);
          }
        }}
      >
        <Button
          onClick={(e) => {
            openerRef.current = e.currentTarget;
            setOpen((prev) => !prev);
          }}
          aria-label={tx("Explore")}
          aria-expanded={open}
          className="imd:hidden h-11 w-11 rounded-full shadow-lg bg-amber-500/90 hover:bg-amber-600 ring-2 ring-amber-400/30 dark:ring-amber-900/50 transition-all active:scale-95 flex items-center justify-center p-0 overflow-hidden cursor-pointer"
          size="icon"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-[47px] w-[47px]"
            viewBox="0 0 100 100"
            fill="none"
          >
            <text
              x="50"
              y="60"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#000000"
              fontSize="140"
              fontWeight="900"
              fontFamily="Arial Black, sans-serif"
            >
              Z
            </text>
          </svg>
        </Button>

        {/* Desktop: round outlined hamburger button (raised so it clears the footer's Shop button), same menu as the round Z button. */}
        <button
          type="button"
          onClick={(e) => {
            openerRef.current = e.currentTarget;
            setOpen((prev) => !prev);
          }}
          aria-haspopup="true"
          aria-expanded={open}
          aria-label={tx("Explore")}
          title={tx("Explore")}
          className="hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-brand/60 bg-background/90 p-0 text-brand shadow-lg backdrop-blur transition-colors hover:border-brand hover:bg-brand/10 dark:text-brand-soft dark:hover:text-white imd:inline-flex"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>

        {open && (
          <div
            ref={menuRef}
            className="fixed md:absolute bottom-20 left-4 right-4 md:left-auto md:right-0 md:bottom-full md:mb-4 w-full max-w-[280px] md:w-72 max-h-[65vh] md:max-h-[75vh] overflow-hidden bg-slate-50 dark:bg-card border border-border shadow-2xl rounded-3xl p-4 text-sm backdrop-blur-2xl z-[62] transition-all duration-200 flex flex-col"
            onMouseEnter={() => {
              if (!isMobile && timeoutRef.current) {
                clearTimeout(timeoutRef.current);
                timeoutRef.current = null;
              }
            }}
          >
            <div className="flex justify-between items-center mb-4 px-2 shrink-0">
              <div className="font-semibold text-foreground text-lg md:text-base">
                Explore Zcash
              </div>
              {isMobile && (
                <button
                  onClick={() => setOpen(false)}
                  className="cursor-pointer text-2xl leading-none text-muted-foreground hover:text-foreground active:scale-90"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="overflow-y-auto pr-1">
              <div className="space-y-1 mb-4">
                {exploreMenu.mainLinks.map((item) => {
                  const href = deepLinkMap[item.label] || item.href;
                  const iconSrc =
                    iconMap[item.label] || `/explore/${folder}/start-here.png`;

                  return (
                    <Link
                      key={item.href}
                      href={href}
                      onClick={handleLinkClick}
                      className="flex items-center gap-4 px-4 py-3 rounded-2xl transition-all hover:bg-brand/10 hover:text-brand dark:hover:bg-brand/20 dark:hover:text-white active:bg-brand/20 active:scale-[0.98] font-medium text-foreground touch-manipulation"
                    >
                      <Image
                        src={iconSrc}
                        alt={item.label}
                        width={24}
                        height={24}
                        className="h-6 w-6 object-contain flex-shrink-0"
                        quality={85} // good balance for icons
                        loading="eager" // critical: load immediately when menu opens
                        priority={false} // only true if you want first 2-3 preloaded extra hard
                      />
                      {tx(item.label)}
                    </Link>
                  );
                })}
              </div>

              <div className="border-t border-border pt-4">
                <div className="font-semibold mb-3 px-3 text-xs uppercase tracking-widest text-muted-foreground">
                  {tx("For Forks & Maintainers")}
                </div>
                {exploreMenu.forkSection.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-4 px-4 py-3 rounded-2xl transition-all hover:bg-brand/10 hover:text-brand dark:hover:bg-brand/20 dark:hover:text-white active:bg-brand/20 active:scale-[0.98] font-medium text-foreground touch-manipulation"
                  >
                    <div className="h-6 w-6 flex-shrink-0 text-foreground">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577 0-.285-.01-1.044-.015-2.051-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222 0 1.604-.015 2.897-.015 3.293 0 .322.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                      </svg>
                    </div>
                    <div>{tx(item.label)}</div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}
