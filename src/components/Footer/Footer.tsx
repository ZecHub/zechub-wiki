"use client";
import { Link } from "@/i18n/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { SeasonalFooterDecorations } from "@/components/SeasonalTheme/SeasonalTheme";

const Footer = () => {
  const { t } = useLanguage();

  return (
    <footer className="relative border-t border-slate-200 bg-slate-100 text-slate-600 dark:border-brand/20 dark:bg-surface dark:text-slate-200">
      <SeasonalFooterDecorations />
      <div className="mx-auto flex w-full max-w-screen-xl flex-col items-center gap-6 px-4 py-8 md:flex-row md:justify-between md:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-1 text-sm md:items-start">
          <span>
            © {new Date().getFullYear()}{" "}
            <Link
              href="https://zechub.social/@Zechub"
              rel="me"
              className="inline-block py-2 font-medium text-slate-800 hover:underline dark:text-slate-200"
            >
              Zechub™
            </Link>
            . {t.footer?.allRightsReserved || "All Rights Reserved"}.
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            <Link href={"/sitemap"} className="inline-block px-1 py-2 hover:underline">
              Sitemap
            </Link>
            {" · "}
            <Link href={"/privacy"} className="inline-block px-1 py-2 hover:underline">
              {t.footer?.privacy || "Privacy"}
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
