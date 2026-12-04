import Image from "next/image";
import { Link } from "@/i18n/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import ResearchArticleAside from "@/components/Research/ResearchArticleAside";
import WikiSectionBanner from "@/components/WikiSectionBanner/WikiSectionBanner";
import type { BreadcrumbItem } from "@/lib/breadcrumbs";
import type { LiveHeroId } from "@/lib/liveHero";

type MdxContainerProps = {
  strings?: { breadcrumb?: string; wiki?: string; research?: string };
  roots: any;
  sideMenu: React.ReactNode;
  children: React.ReactNode;
  hasSideMenu: boolean;
  heroImage?: {
    src?: string;
    darkSrc?: string;
    width?: number;
    height?: number;
  };
  /** Hides the decorative banner image above the article (minimal layout). */
  hideBanner?: boolean;
  /**
   * Trail shown above the article, so a reader landing on a deep page can see
   * where it sits. Research pages render their own inside the variant below.
   */
  breadcrumbs?: BreadcrumbItem[];
  /** Live HTML hero instead of a static section banner image. */
  liveHero?: LiveHeroId;
  /** BitMEX-style editorial layout for research article pages. */
  layoutVariant?: "default" | "research";
  researchMeta?: {
    breadcrumbLabel: string;
    shareUrl: string;
    pageTitle: string;
  };
};

const defaultImgSource = "/wiki-banner.avif";

export default async function MdxContainer({
  strings,
  heroImage = {
    src: defaultImgSource,
    darkSrc: defaultImgSource,
    width: 800,
    height: 50,
  },
  sideMenu,
  roots = [],
  hasSideMenu = false,
  children,
  breadcrumbs,
  liveHero,
  layoutVariant = "default",
  researchMeta,
  hideBanner = false,
}: MdxContainerProps) {
  const lightSrc = heroImage?.src ?? defaultImgSource;
  const darkSrc = heroImage?.darkSrc ?? lightSrc;
  const width = heroImage?.width ?? 800;
  const height = heroImage?.height ?? 50;
  const isResearchArticle = layoutVariant === "research" && researchMeta;

  return (
    <main>
      {!isResearchArticle && !hideBanner ? (
        liveHero ? (
          <WikiSectionBanner id={liveHero} />
        ) : (
          <div className="mb-5 flex w-full justify-center rounded bg-transparent pb-0 imd:pb-4">
            {/* Light mode image */}
            <Image
              className="mb-5 w-full object-cover dark:hidden"
              alt="wiki-banner"
              width={width}
              height={height}
              src={lightSrc}
            />
            {/* Dark mode image */}
            <Image
              className="mb-5 hidden w-full object-cover dark:block"
              alt="wiki-banner"
              width={width}
              height={height}
              src={darkSrc}
            />
          </div>
        )
      ) : null}

      <div
        id="content"
        className={`container m-auto flex h-auto flex-col space-y-5 px-2 pt-5 ${
          hasSideMenu && roots && roots.length > 0
            ? "lg:flex-row lg:space-x-12"
            : "lg:flex-col"
        }`}
      >
        {hasSideMenu && (
          <div className="relative w-full shrink-0 lg:w-72 lg:min-w-[18rem] lg:max-w-xs">
            {sideMenu}
          </div>
        )}
        {isResearchArticle && researchMeta ? (
          <div className="flex min-w-0 flex-1 flex-col gap-10 lg:gap-12 xl:flex-row xl:items-start">
            <section
              style={{ margin: "auto" }}
              className="h-auto w-full border-t p-3 dark:border-slate-400 xl:flex-1 xl:border-l"
            >
              <nav
                className="mb-6 text-xs font-medium text-muted-foreground"
                aria-label={strings?.breadcrumb ?? "Breadcrumb"}
              >
                <ol className="flex flex-wrap items-center gap-1.5">
                  <li>
                    <Link
                      href="/"
                      className="transition-colors hover:text-foreground"
                    >
                      {strings?.wiki ?? "Wiki"}
                    </Link>
                  </li>
                  <li aria-hidden className="text-muted-foreground/80">
                    /
                  </li>
                  <li>
                    <Link
                      href="/research"
                      className="transition-colors hover:text-foreground"
                    >
                      {strings?.research ?? "Research"}
                    </Link>
                  </li>
                  <li aria-hidden className="text-muted-foreground/80">
                    /
                  </li>
                  <li className="text-foreground/90">
                    {researchMeta.breadcrumbLabel}
                  </li>
                </ol>
              </nav>
              <div className="research-article-mdx max-w-none [&_img]:max-w-full [&_img]:rounded-lg">
                {children}
              </div>
            </section>
            <ResearchArticleAside
              title={researchMeta.pageTitle}
              shareUrl={researchMeta.shareUrl}
            />
          </div>
        ) : (
          <section
            className={`mdx-article h-auto min-w-0 w-full overflow-x-auto p-3 dark:border-slate-400 ${
              hasSideMenu ? "lg:border-l" : ""
            }`}
          >
            {breadcrumbs ? <Breadcrumbs items={breadcrumbs} label={strings?.breadcrumb} /> : null}
            {children}
          </section>
        )}
      </div>
    </main>
  );
}
