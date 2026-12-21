"use client";
import { Link } from "@/i18n/navigation";
import { BookOpen } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import WalletItem from "@/components/Wallet/WalletItem";
import FilterToggle from "@/components/FilterToggle";
import { baseFeatureName } from "@/lib/walletFeatureLinks";
import { useLanguage } from "@/context/LanguageContext";
import {
  NETWORK_UPGRADE_CATEGORY,
  getNetworkUpgradeFilterValues,
  walletSupportsNetworkUpgrade,
  type WalletNetworkUpgrade,
} from "@/lib/walletFilterInfo";
import {
  buildWalletFilterSearch,
  parseWalletFilters,
  toWalletFilterToken,
  type WalletFilterValueResolver,
} from "@/lib/walletFilterUrl";

interface Wallet {
  title: string;
  url: string;
  imageUrl: string;
  devices: string[];
  pools: string[];
  features: string[];
  operatingSystem: string[];
  walletSupport: string[];
  syncSpeed: string;
  nu7?: string;
  networkUpgrades?: WalletNetworkUpgrade[];
  nymMixnet?: string;
  sourceCode?: string;
  source?: string;
  status?: string;
  statusReason?: string;
  stage?: string;
}

// A deprecated wallet (end-of-life, archived, or no longer supports Zcash)
// leaves the directory — no filters, no counts — and is listed at the bottom.
const isDeprecated = (w: Wallet) => w.status?.toLowerCase() === "deprecated";

const hasPublicSource = (w: Wallet) =>
  /^https?:\/\//i.test(w.sourceCode?.trim() ?? "");

const sourceStatus = (w: Wallet) => {
  const source = w.source?.trim().toLowerCase();
  if (source === "open source") return "Open Source";
  if (source === "closed source") return "Closed Source";
  return hasPublicSource(w) ? "Open Source" : "Closed Source";
};

const isBeta = (w: Wallet) => w.stage?.trim().toLowerCase() === "beta";

// NU7 compatibility sorting order.
const NU7_ORDER = [
  "compatible",
  "compatible for transparent zec",
  "in progress",
  "not ready",
  "not verified",
];
const nu7Index = (value?: string) => {
  const i = NU7_ORDER.indexOf(value?.trim().toLowerCase() ?? "");
  return i === -1 ? NU7_ORDER.length : i;
};
const walletNu7Status = (w: Wallet) =>
  w.nu7 ?? w.networkUpgrades?.find((upgrade) => upgrade.version === "NU7")?.status;
const nu7Rank = (w: Wallet) => nu7Index(walletNu7Status(w));

const splitFilterKey = (filter: string): [string, string] => {
  const separator = filter.indexOf(":");
  return separator === -1
    ? [filter, ""]
    : [filter.slice(0, separator), filter.slice(separator + 1)];
};

const buildWalletFilterOptions = (allWallets: Wallet[]) => {
  const activeWallets = allWallets.filter((wallet) => !isDeprecated(wallet));
  const devicesSet = new Set<string>();
  const operatingSystemSet = new Set<string>();
  const poolsSet = new Set<string>();
  const walletSupportSet = new Set<string>();
  const featuresSet = new Set<string>();
  const stageSet = new Set<string>();
  const nymMixnetSet = new Set<string>();

  activeWallets.forEach((wallet) => {
    wallet.devices.forEach((device) => devicesSet.add(device.trim()));
    wallet.operatingSystem?.forEach((os) => operatingSystemSet.add(os.trim()));
    wallet.pools.forEach((pool) => poolsSet.add(pool.trim()));
    wallet.walletSupport?.forEach((support) =>
      walletSupportSet.add(support.trim()),
    );
    wallet.features.forEach((feature) => featuresSet.add(feature.trim()));
    if (wallet.stage) stageSet.add(wallet.stage.trim());
    if (wallet.nymMixnet) nymMixnetSet.add(wallet.nymMixnet.trim());
  });

  const sorted = (values: Set<string>) =>
    new Set(Array.from(values).sort((a, b) => a.localeCompare(b)));

  return {
    Devices: sorted(devicesSet),
    "Operating System": sorted(operatingSystemSet),
    Pools: sorted(poolsSet),
    "Wallet Support": sorted(walletSupportSet),
    Features: sorted(featuresSet),
    Stage: sorted(stageSet),
    "Nym Mixnet": sorted(nymMixnetSet),
    Source: new Set(["Open Source", "Closed Source"]),
    [NETWORK_UPGRADE_CATEGORY]: new Set(
      getNetworkUpgradeFilterValues(activeWallets),
    ),
  };
};

interface Props {
  allWallets: Wallet[];
}

const WalletList: React.FC<Props> = ({ allWallets }) => {
  const filters = useMemo(
    () => buildWalletFilterOptions(allWallets),
    [allWallets],
  );
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [urlFiltersApplied, setUrlFiltersApplied] = useState(false);
  const urlFiltersAppliedRef = useRef(false);
  const [copiedFilterUrl, setCopiedFilterUrl] = useState(false);

  const resolveFilterValue: WalletFilterValueResolver = useCallback(
    (category, value) => {
      const options = filters[category];
      if (!options) return undefined;

      const needle = value.toLowerCase();
      const token = toWalletFilterToken(value).toLowerCase();

      return [...options].find(
        (option) =>
          option.toLowerCase() === needle ||
          toWalletFilterToken(option).toLowerCase() === token,
      );
    },
    [filters],
  );

  useEffect(() => {
    if (urlFiltersAppliedRef.current) return;
    urlFiltersAppliedRef.current = true;

    // Read the URL after mount, not in a useState initializer: the server has no
    // location.search, so reading it during render would break hydration.
    const initialFilters = parseWalletFilters(
      window.location.search,
      resolveFilterValue,
    );
    if (initialFilters.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveFilters((prev) =>
        Array.from(new Set([...prev, ...initialFilters])),
      );
    }
    setUrlFiltersApplied(true);
  }, [resolveFilterValue]);

  useEffect(() => {
    if (!urlFiltersApplied) return;

    const search = buildWalletFilterSearch(
      window.location.search,
      activeFilters,
    );
    const url = new URL(window.location.href);
    url.search = search;

    if (url.href !== window.location.href) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, [activeFilters, urlFiltersApplied]);

  const [likes, setLikes] = useState<{ [key: string]: number }>({});
  const [error, setError] = useState<{ [key: string]: string }>({});
  const [success, setSuccess] = useState<{ [key: string]: string }>({});
  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const filterTriggerRef = useRef<HTMLButtonElement>(null);
  const closeFilterRef = useRef<HTMLButtonElement>(null);

  const { t } = useLanguage();
  const filtersLabel = t?.wallets?.filters ?? "Filters";
  const walletCountLabel = (count: number) =>
    count === 1
      ? (t?.wallets?.walletCountOne ?? "1 wallet")
      : (t?.wallets?.walletCount ?? "{count} wallets").replace("{count}", String(count));
  const activeCountLabel = (count: number) =>
    (t?.wallets?.activeCount ?? "{count} active").replace("{count}", String(count));
  const closeLabel = t?.wallets?.close ?? "Close";
  const clearAllLabel = t?.wallets?.clearAll ?? "Clear all";
  const readViewLabel = t?.wallets?.readView ?? "Read view";
  const hideFiltersLabel = t?.wallets?.hideFilters ?? "Hide filters";
  const noResultsLabel =
    t?.wallets?.noResults ?? "No wallets match these filters.";
  const noResultsHint =
    t?.wallets?.noResultsHint ??
    "Try removing a filter or clearing all to see more wallets.";
  const savedReviewMsg = t?.wallets?.savedReview ?? "We saved your review!";
  const errorGettingLikesMsgPrefix =
    t?.wallets?.errorGettingLikes ?? "Error getting likes:";
  const errorUpdatingRatingPrefix =
    t?.wallets?.errorUpdatingRating ?? "Error updating rating:";

  const deprecatedTitle =
    t?.wallets?.deprecatedTitle ?? "Deprecated / no longer supports Zcash";
  const deprecatedNote =
    t?.wallets?.deprecatedNote ??
    "Kept for reference only. Do not use these wallets for new funds.";
  const betaTitle = t?.wallets?.betaTitle ?? "Beta wallets";
  const betaNote =
    t?.wallets?.betaNote ?? "Test releases. Expect rough edges and use small amounts.";

  const handleToggleFilter = () => setIsFilterVisible((v) => !v);
  const showWalletsLabel = (count: number) =>
    count === 1
      ? (t?.wallets?.showWallet ?? "Show 1 wallet")
      : (t?.wallets?.showWallets ?? "Show {count} wallets").replace("{count}", String(count));

  const copyFilterUrl = async () => {
    const search = buildWalletFilterSearch(
      window.location.search,
      activeFilters,
    );
    const url = new URL(window.location.href);
    url.search = search;

    const markCopied = () => {
      setCopiedFilterUrl(true);
      window.setTimeout(() => setCopiedFilterUrl(false), 2000);
    };

    try {
      await navigator.clipboard.writeText(url.href);
      markCopied();
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = url.href;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        markCopied();
      } catch {
        // Clipboard access is unavailable; leave the button unchanged.
      }
    }
  };

  const activeWallets = allWallets.filter((w) => !isDeprecated(w));
  const deprecatedWallets = allWallets
    .filter(isDeprecated)
    .sort((a, b) => a.title.localeCompare(b.title));

  useEffect(() => {
    const fetchLikes = async () => {
      let initialLikes: { [key: string]: number } = {};
      try {
        const response = await fetch("/api/wallet-likes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "", delta: 0 }),
        });
        if (response.ok) {
          initialLikes = await response.json();
        }
      } catch (error) {
        console.log(`${errorGettingLikesMsgPrefix} ${error}`);
      }

      allWallets.forEach((wallet) => {
        if (!initialLikes[wallet.title]) initialLikes[wallet.title] = 0;
      });
      setLikes(initialLikes);
    };

    fetchLikes();
  }, [allWallets, errorGettingLikesMsgPrefix]);

  function toggleFilter(filterCategory: string, filterValue: string) {
    const filterKey = `${filterCategory}:${filterValue}`;
    setActiveFilters((prev) =>
      prev.includes(filterKey)
        ? prev.filter((f) => f !== filterKey)
        : [...prev, filterKey],
    );
  }

  const handleLike = async (walletTitle: string) => {
    setSuccess({});
    setError({});
    try {
      const response = await fetch("/api/wallet-likes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: walletTitle, delta: 1 }),
      });
      if (response.ok) {
        setLikes((prev) => ({ ...prev, [walletTitle]: prev[walletTitle] + 1 }));
        setSuccess({ [walletTitle]: savedReviewMsg });
      } else {
        const data = await response.json();
        setError({ [walletTitle]: data.message });
      }
    } catch (error) {
      setError({ [walletTitle]: `${errorUpdatingRatingPrefix} ${error}` });
    }
  };

  const handleDislike = async (walletTitle: string) => {
    setSuccess({});
    setError({});
    try {
      const response = await fetch("/api/wallet-likes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: walletTitle, delta: -1 }),
      });
      if (response.ok) {
        setLikes((prev) => ({ ...prev, [walletTitle]: prev[walletTitle] - 1 }));
        setSuccess({ [walletTitle]: savedReviewMsg });
      } else {
        const data = await response.json();
        setError({ [walletTitle]: data.message });
      }
    } catch (error) {
      setError({ [walletTitle]: `${errorUpdatingRatingPrefix} ${error}` });
    }
  };

  const matchesFilters = (wallet: Wallet) =>
    activeFilters.every((filter) => {
      const [category, value] = splitFilterKey(filter);
      if (category === "Devices") return wallet.devices.includes(value);
      if (category === "Operating System") return wallet.operatingSystem?.includes(value) ?? false;
      if (category === "Pools") return wallet.pools.includes(value);
      if (category === "Wallet Support") return wallet.walletSupport?.includes(value) ?? false;
      if (category === "Features")
        return wallet.features.some((f) => baseFeatureName(f) === value);
      if (category === "Stage") return wallet.stage === value;
      if (category === "Nym Mixnet") return wallet.nymMixnet === value;
      if (category === "Source") return sourceStatus(wallet) === value;
      if (category === NETWORK_UPGRADE_CATEGORY)
        return walletSupportsNetworkUpgrade(wallet, value);
      return true;
    });
  const filteredWallets = activeWallets.filter(matchesFilters);
  // The same filters apply to the deprecated section, so a filtered view never
  // lists deprecated wallets that don't match; the section hides when none do.
  const filteredDeprecated = deprecatedWallets.filter(matchesFilters);

  // NU7-compatible wallets first, then In Progress, Not Ready and Not verified;
  // the rating orders wallets within each group.
  const sortedWallets = [...filteredWallets].sort(
    (a, b) =>
      nu7Rank(a) - nu7Rank(b) ||
      (likes[b.title] ?? 0) - (likes[a.title] ?? 0),
  );

  const productionWallets = sortedWallets.filter((wallet) => !isBeta(wallet));
  const betaWallets = sortedWallets.filter(isBeta);

  const renderWalletCard = (wallet: Wallet, deprecated?: string) => (
    <WalletItem
      key={wallet.title}
      title={wallet.title}
      link={wallet.url}
      logo={wallet.imageUrl}
      tags={[
        { category: "Devices", values: wallet.devices },
        { category: "Pools", values: wallet.pools },
        { category: "Features", values: wallet.features },
      ]}
      likes={likes[wallet.title] || 0}
      syncSpeed={wallet.syncSpeed}
      nu7={wallet.nu7}
      networkUpgrades={wallet.networkUpgrades}
      stage={wallet.stage}
      nymMixnet={wallet.nymMixnet}
      sourceCode={wallet.sourceCode}
      source={wallet.source}
      deprecated={deprecated}
      onLike={() => handleLike(wallet.title)}
      onDislike={() => handleDislike(wallet.title)}
      error={error[wallet.title]}
      success={success[wallet.title]}
    />
  );

  const renderCopyFilterUrlButton = () => (
    <button
      type="button"
      className="wl-copy-filter-url"
      onClick={copyFilterUrl}
      aria-label={copiedFilterUrl ? "Filter URL copied" : "Copy filter URL"}
      title={copiedFilterUrl ? "Copied" : "Copy filter URL"}
    >
      {copiedFilterUrl ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );

  return (
    <>
      <div className="wl-root">
        {/* Mobile header */}
        <div className="wl-mobile-header">
          <span className="wl-mobile-title" aria-live="polite">
            {walletCountLabel(sortedWallets.length)}
          </span>
          <div className="flex items-center gap-2">
            <Link
              href="/using-zcash/wallets"
              className="wl-btn-read text-sm"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              {readViewLabel}
            </Link>
            <button
              type="button"
              ref={filterTriggerRef}
              aria-haspopup="dialog"
              aria-expanded={isFilterVisible}
              className="wl-btn focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              onClick={handleToggleFilter}
            >
              <svg className="wl-btn-icon" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
                <circle cx="16" cy="6" r="2" />
                <circle cx="10" cy="12" r="2" />
                <circle cx="18" cy="18" r="2" />
              </svg>
              {filtersLabel}
              {activeFilters.length > 0 && (
                <>
                  <span className="wl-active-count" aria-hidden="true">{activeFilters.length}</span>
                  <span className="sr-only">, {activeCountLabel(activeFilters.length)}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Active filter chips */}
        {activeFilters.length > 0 && (
          <div className="wl-active-chips">
            {activeFilters.map((item) => {
              const [, value] = splitFilterKey(item);

              return (
                <button
                  type="button"
                  key={item}
                  className="wl-chip focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                  onClick={(event) => {
                    const neighbor = event.currentTarget.nextElementSibling ?? event.currentTarget.previousElementSibling;
                    setActiveFilters((prev) => prev.filter((filter) => filter !== item));
                    if (neighbor instanceof HTMLButtonElement) neighbor.focus();
                    else filterTriggerRef.current?.focus();
                  }}
                >
                  {value}
                  <span className="wl-chip-x">{closeLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="wl-layout">
          {/* Desktop sidebar — always visible */}
          <aside className="wl-sidebar">
            <div className="wl-sidebar-header">
              <p className="wl-sidebar-title">{filtersLabel}</p>
              {renderCopyFilterUrlButton()}
            </div>
            <div className="wl-sidebar-panel">
              <FilterToggle
                filters={filters}
                activeFilters={activeFilters}
                toggleFilter={toggleFilter}
                handleToggleFilter={handleToggleFilter}
              />
            </div>
          </aside>

          {/* Results */}
          <section className="wl-results">
            <div className="wl-results-meta wl-results-toolbar">
              <span className="wl-results-count" aria-live="polite">
                {walletCountLabel(sortedWallets.length)}
              </span>
              <Link href="/using-zcash/wallets" className="wl-btn-read">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                {readViewLabel}
              </Link>
            </div>

            {activeFilters.length > 0 && (
              <div className="wl-active-chips wl-active-chips-desktop">
                {activeFilters.map((item) => {
                  const [, value] = splitFilterKey(item);
                  return (
                    <button
                      type="button"
                      key={item}
                      className="wl-chip focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                      onClick={(event) => {
                        const neighbor = event.currentTarget.nextElementSibling ?? event.currentTarget.previousElementSibling;
                        setActiveFilters((prev) => prev.filter((filter) => filter !== item));
                        if (neighbor instanceof HTMLButtonElement) neighbor.focus();
                      }}
                    >
                      {value}
                      <span className="wl-chip-x">{closeLabel}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="text-sm font-medium text-brand dark:text-brand-soft underline-offset-2 hover:underline ml-1"
                  onClick={() => setActiveFilters([])}
                >
                  {clearAllLabel}
                </button>
              </div>
            )}

            {sortedWallets.length === 0 && filteredDeprecated.length === 0 && (
              <div className="wl-empty">
                <p className="text-base font-medium text-slate-700 dark:text-slate-200">{noResultsLabel}</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{noResultsHint}</p>
                {activeFilters.length > 0 && (
                  <button
                    type="button"
                    className="wl-btn mt-4"
                    onClick={() => setActiveFilters([])}
                  >
                    {clearAllLabel}
                  </button>
                )}
              </div>
            )}

            <div className="wl-wallet-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {productionWallets.map((wallet) => renderWalletCard(wallet))}
            </div>

            {betaWallets.length > 0 && (
              <section className="mt-10">
                <h3 className="text-xl font-bold text-slate-700 dark:text-slate-200">
                  {betaTitle} ({betaWallets.length})
                </h3>
                <p className="mt-1 mb-4 text-sm text-slate-500 dark:text-slate-400">
                  {betaNote}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {betaWallets.map((wallet) => renderWalletCard(wallet))}
                </div>
              </section>
            )}

            {filteredDeprecated.length > 0 && (
              <details open className="wl-deprecated mt-10 rounded-2xl border border-rose-200 dark:border-rose-900/60">
                <summary className="cursor-pointer px-5 py-4 font-semibold text-rose-700 dark:text-rose-300">
                  {deprecatedTitle} ({filteredDeprecated.length})
                </summary>
                <p className="px-5 text-sm text-slate-500 dark:text-slate-400">{deprecatedNote}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-5">
                  {filteredDeprecated.map((wallet) =>
                    renderWalletCard(wallet, wallet.statusReason ?? ""),
                  )}
                </div>
              </details>
            )}
          </section>
        </div>

        {/* Mobile drawer */}
        {isFilterVisible && (
          // z-[300]: above the site header (Navigation, z-200), which otherwise
          // covers the top of the panel on phones. dvh, not vh: vh includes the
          // area behind the browser's own toolbars, pushing the panel's top
          // row off-screen.
          <Dialog
            open={isFilterVisible}
            onClose={() => setIsFilterVisible(false)}
            initialFocus={closeFilterRef}
            className="wl-root wl-mobile-drawer fixed inset-0 z-[300] bg-black/60 flex items-end"
          >
            <DialogPanel
              className="bg-white dark:bg-slate-900 w-full max-h-[85dvh] rounded-t-3xl overflow-hidden shadow-xl flex flex-col"
            >
              <div className="wl-drawer-header px-6 py-4 border-b flex items-center justify-between gap-3">
                <DialogTitle as="span" className="text-lg font-semibold">{filtersLabel}</DialogTitle>
                <div className="flex items-center gap-4">
                  {renderCopyFilterUrlButton()}
                  {activeFilters.length > 0 && (
                    <button
                      type="button"
                      className="text-sm font-medium text-brand dark:text-brand-soft underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-brand rounded"
                      onClick={() => setActiveFilters([])}
                    >
                      {clearAllLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    ref={closeFilterRef}
                    aria-label={closeLabel}
                    className="w-9 h-9 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-brand"
                    onClick={() => setIsFilterVisible(false)}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </div>
              </div>

              {/* Apply: at the top, before the filters, so it is visible without
                  scrolling; the count follows every toggle. */}
              <div className="px-6 pt-4 pb-2">
                <button
                  type="button"
                  className="wl-btn-apply w-full rounded-xl bg-brand hover:bg-brand-hover text-on-brand font-semibold py-3 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                  onClick={() => setIsFilterVisible(false)}
                >
                  {showWalletsLabel(sortedWallets.length)}
                </button>
              </div>

              <div className="wl-drawer-content px-6 pb-6 pt-2 overflow-y-auto flex-1 min-h-0">
                <FilterToggle
                  filters={filters}
                  activeFilters={activeFilters}
                  toggleFilter={toggleFilter}
                  handleToggleFilter={handleToggleFilter}
                />
              </div>
            </DialogPanel>
          </Dialog>
        )}
      </div>
    </>
  );
};

export default WalletList;
