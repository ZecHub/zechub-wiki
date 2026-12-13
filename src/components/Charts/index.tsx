"use client";

import { Button } from "@/components/UI/shadcn/button";
import {
  BarChart3,
  FileText,
  Shield,
  Award,
  Play,
  Eye,
  Rss,
  Activity,
  TrendingUp,
  ChevronDown,
  Check,
} from "lucide-react";
import { FaYoutube } from "react-icons/fa";
import { useEffect, useState, useRef, startTransition } from "react";
import { Link } from "@/i18n/navigation";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "@/i18n/navigation";
import "./index.css";
import useExportDashboardAsPNG from "@/hooks/useExportDashboardAsPNG";
import { useLanguage } from "@/context/LanguageContext";
import LiteYouTube from "@/components/LiteYouTube";
import NamadaChart from "./Namada/NamadaChart";
import PenumbraChart from "./Penumbra/PenumbraChart";
import ZcashChart from "./Zcash/ZcashChart";
import { ProposalsList } from "@/components/Proposals";
import type { ZipsData } from "@/app/[locale]/zips-grants/ZipAndGrantsGovernance";
import CodePulse from "@/components/CodePulse";
import PriceTrend from "./PriceTrend";

const ZCGDashboard = dynamic(
  () =>
    import("@/app/[locale]/zips-grants/ZipAndGrantsGovernance").then(
      (m) => m.ZipAndGrantsGovernance,
    ),
  { ssr: false },
);

type ViewType = "dashboard" | "price" | "proposals" | "zcg" | "youtube" | "codepulse";
type SubViewType = "top" | "latest";
type ChannelType =
  | "ZecHub"
  | "Zcash Foundation"
  | "Shielded Labs"
  | "Zcash Media"
  | "Zcash Brasil";

interface ChannelConfig {
  value: ChannelType;
  name: string;
}

const channelConfigs: ChannelConfig[] = [
  { value: "ZecHub", name: "ZecHub" },
  { value: "Zcash Foundation", name: "Zcash Foundation" },
  { value: "Shielded Labs", name: "Shielded Labs" },
  { value: "Zcash Media", name: "Zcash Media" },
  { value: "Zcash Brasil", name: "Zcash Brasil" },
];

type DashboardDictionary = {
  pages?: {
    dashboard?: {
      charts?: {
        headerTitle?: string;
        headerSubtitle?: string;
        shieldedNetworks?: string;
        totalVideos?: string;
        totalViews?: string;
        mostViewed?: string;
        viewsSuffix?: string;
        searchPlaceholder?: string;
        top15ByViews?: string;
        latest15Videos?: string;
        sortByNewest?: string;
        sortByViews?: string;
        top15VideosByViews?: string;
        latest15VideosSortedByViews?: string;
        tabs?: {
          zechubDashboard?: string;
          governanceDashboard?: string;
          treasuryDashboard?: string;
          zcgDashboard?: string;
          youtubeDashboard?: string;
          codePulse?: string;
          priceTrend?: string;
        };
      };
    };
  };
};

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard" className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-7xl animate-pulse space-y-8">
        <div className="mx-auto max-w-2xl space-y-3 pt-12 text-center">
          <div className="mx-auto h-9 w-72 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="mx-auto h-4 w-96 max-w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-11 w-36 rounded-3xl bg-slate-200 dark:bg-slate-800" />)}
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-64 rounded-2xl border border-slate-200 bg-white/70 p-6 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mx-auto mt-12 h-4 w-28 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mx-auto mt-5 h-12 w-36 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
        <div className="h-[28rem] rounded-3xl border border-slate-200 bg-white/70 dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
      <span className="sr-only">Loading dashboard data…</span>
    </div>
  );
}

const Dashboard = ({
  dict,
  zipsData,
}: {
  dict?: DashboardDictionary;
  zipsData: ZipsData;
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { t: languageDict } = useLanguage();

  const [selectedCrypto, setSelectedCrypto] = useState("zcash");
  const [open, setOpen] = useState(false);
  const [currentView, setCurrentView] = useState<ViewType>("dashboard");
  const [subView, setSubView] = useState<SubViewType>("top");
  const [latestSortByViews, setLatestSortByViews] = useState(false);
  const [currentChannel, setCurrentChannel] = useState<ChannelType>("ZecHub");
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [channelSearchTerm, setChannelSearchTerm] = useState("");
  const [mobileTabOpen, setMobileTabOpen] = useState(false);
  const [loadingDashboard, setLoadingDashboard] = useState(true);

  const allowedTabs: ViewType[] = [
    "dashboard",
    "price",
    "proposals",
    "zcg",
    "youtube",
    "codepulse",
  ];

  // YouTube state variables
  const [zecSorted, setZecSorted] = useState<any>({ videos: [] });
  const [zecDate, setZecDate] = useState<any>({ videos: [] });
  const [slSorted, setSlSorted] = useState<any>({ videos: [] });
  const [slDate, setSlDate] = useState<any>({ videos: [] });
  const [zfSorted, setZfSorted] = useState<any>({ videos: [] });
  const [zfDate, setZfDate] = useState<any>({ videos: [] });
  const [zmSorted, setZmSorted] = useState<any>({ videos: [] });
  const [zmDate, setZmDate] = useState<any>({ videos: [] });
  const [zbSorted, setZbSorted] = useState<any>({ videos: [] });
  const [zbDate, setZbDate] = useState<any>({ videos: [] });
  const [searchTerm, setSearchTerm] = useState("");

  const t =
    languageDict?.pages?.dashboard?.charts || dict?.pages?.dashboard?.charts;

  const dropdownRef = useRef<HTMLDivElement>(null);
  const { divChartRef, handleSaveToPng } = useExportDashboardAsPNG();

  // Load YouTube data & manage safe dashboard render timing
  useEffect(() => {
    if (currentView === "youtube") {
      fetch("/data/youtube/ZecHubSorted.json")
        .then((r) => r.json())
        .then(setZecSorted);
      fetch("/data/youtube/ZecHubByDate.json")
        .then((r) => r.json())
        .then(setZecDate);
      fetch("/data/youtube/SLSorted.json")
        .then((r) => r.json())
        .then(setSlSorted);
      fetch("/data/youtube/SLByDate.json")
        .then((r) => r.json())
        .then(setSlDate);
      fetch("/data/youtube/ZFSorted.json")
        .then((r) => r.json())
        .then(setZfSorted);
      fetch("/data/youtube/ZFByDate.json")
        .then((r) => r.json())
        .then(setZfDate);
      fetch("/data/youtube/ZMSorted.json")
        .then((r) => r.json())
        .then(setZmSorted);
      fetch("/data/youtube/ZMByDate.json")
        .then((r) => r.json())
        .then(setZmDate);
      fetch("/data/youtube/ZBSorted.json")
        .then((r) => r.json())
        .then(setZbSorted);
      fetch("/data/youtube/ZBByDate.json")
        .then((r) => r.json())
        .then(setZbDate);
    }
    
    // Give charts a brief loading window so numbers don't flash 0 ZEC
    setLoadingDashboard(true);
    const timer = setTimeout(() => setLoadingDashboard(false), 1500);
    return () => clearTimeout(timer);
  }, [currentView]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const changeView = (view: ViewType) => {
    startTransition(() => {
      setCurrentView(view);
    });
    const nextParams = new URLSearchParams(window.location.search);
    if (view === "dashboard") {
      nextParams.delete("tab");
    } else {
      nextParams.set("tab", view);
    }
    if (!pathname) return;
    const queryString = nextParams.toString();
    const url = queryString ? `${pathname}?${queryString}` : pathname;
    router.replace(url, { scroll: false });

    if (view !== "youtube") {
      setSubView("top");
      setLatestSortByViews(false);
    }
  };

  useEffect(() => {

    const tab = new URLSearchParams(window.location.search).get("tab");
    if (!tab) {
      setCurrentView("dashboard");
      return;
    }
    if (allowedTabs.includes(tab as ViewType)) {
      setCurrentView(tab as ViewType);
    }
  }, [pathname]);
  if (loadingDashboard) {
    return <DashboardSkeleton />;
  }
    
  const tabs = [
    {
      key: "dashboard" as const,
      label: t?.tabs?.zechubDashboard || "ZecHub Dashboard",
      icon: <BarChart3 className="w-5 h-5" />,
    },
    {
      key: "price" as const,
      label: t?.tabs?.priceTrend || "Price Trend",
      icon: <TrendingUp className="w-5 h-5" />,
    },
    {
      key: "proposals" as const,
      label: t?.tabs?.governanceDashboard || "Governance Dashboard",
      icon: <FileText className="w-5 h-5" />,
    },
    {
      key: "zcg" as const,
      label: t?.tabs?.zcgDashboard || "ZCG Dashboard",
      icon: <Award className="w-5 h-5" />,
    },
    {
      key: "youtube" as const,
      label: t?.tabs?.youtubeDashboard || "YouTube Dashboard",
      icon: <FaYoutube className="w-5 h-5" />,
    },
    {
      key: "codepulse" as const,
      label: t?.tabs?.codePulse || "Code Pulse",
      icon: <Activity className="w-5 h-5" />,
    },
  ];

  // YouTube helper functions
  const getChannelData = (channel: ChannelType, isDate = false) => {
    const map = isDate
      ? {
          ZecHub: zecDate,
          "Shielded Labs": slDate,
          "Zcash Foundation": zfDate,
          "Zcash Media": zmDate,
          "Zcash Brasil": zbDate,
        }
      : {
          ZecHub: zecSorted,
          "Shielded Labs": slSorted,
          "Zcash Foundation": zfSorted,
          "Zcash Media": zmSorted,
          "Zcash Brasil": zbSorted,
        };
    const data = map[channel] || { videos: [], channelIcon: "" };
    return {
      videos: data.videos || [],
      icon: data.channelIcon || "",
    };
  };

  const { videos: currentSorted, icon: currentChannelIcon } =
    getChannelData(currentChannel);
  const { videos: currentDate } = getChannelData(currentChannel, true);

  const filteredSorted = currentSorted.filter(
    (v: any) =>
      v?.title?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false,
  );
  const filteredDate = currentDate.filter(
    (v: any) =>
      v?.title?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false,
  );

  const displayedVideos =
    subView === "top"
      ? filteredSorted.slice(0, 15)
      : latestSortByViews
        ? filteredDate
            .slice(0, 15)
            .sort((a: any, b: any) => (b.views || 0) - (a.views || 0))
        : filteredDate.slice(0, 15);

  // Bars are relative to the most viewed video in the list; the "Latest"
  // list is in date order, so that is not necessarily the first one.
  const maxDisplayedViews = Math.max(
    1,
    ...displayedVideos.map((v: any) => v.views || 0),
  );

  const totalVideos = currentSorted.length;
  const totalViews = currentSorted.reduce(
    (sum: number, v: any) => sum + (v?.views || 0),
    0,
  );
  const mostViewed = currentSorted[0] || {};
  const formatViews = (views: number) => views.toLocaleString();

  return (
    <div className="relative min-h-screen overflow-hidden p-4 md:p-6">
      <PriceTrend background />
      <div className="max-w-7xl mx-auto space-y-8 relative">
        {/* HEADER */}
        <div className="mt-12 text-center">
          <div className="flex items-center justify-center gap-4">
            <h1 className="text-3xl font-bold text-foreground">
              {t?.headerTitle || "Dashboard(s)"}
            </h1>
            <a
              href="/rss.xml"
              target="_blank"
              rel="noopener noreferrer"
              title="Subscribe to ZecHub Dashboard RSS Feed"
              className="text-orange-500 hover:text-orange-600 transition-colors p-2 rounded-lg hover:bg-orange-100 dark:hover:bg-orange-950"
            >
              <Rss size={28} strokeWidth={2.5} />
            </a>
          </div>
          <p className="text-muted-foreground">
            {t?.headerSubtitle || "Analyze Zcash network metrics and trends"}
          </p>
        </div>

        {/* MAIN TABS - Improved mobile styling */}
        {/* DESKTOP TABS — hidden on mobile */}
        <div className="hidden md:flex flex-wrap justify-center gap-2">
          {tabs.map((tab) => (
            <Button
              key={tab.key}
              className={`cursor-pointer px-3 py-2 md:px-5 md:py-2.5 rounded-3xl font-semibold flex items-center gap-2 transition-all text-sm flex-1 md:flex-none justify-center ${
                currentView === tab.key
                  ? "bg-brand-hover text-white shadow-lg dark:bg-brand-hover hover:bg-brand-hover dark:hover:bg-brand-hover"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-brand-hover dark:hover:bg-brand-hover hover:text-white"
              }`}
              onClick={() => changeView(tab.key)}
            >
              {tab.icon}
              {tab.label}
            </Button>
          ))}
        </div>

        {/* MOBILE TABS — collapsible dropdown, hidden on desktop */}
        <div className="md:hidden relative z-50">
          <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-visible bg-slate-50 dark:bg-slate-900">
            <button
              onClick={() => setMobileTabOpen((prev) => !prev)}
              className="flex items-center gap-3 w-full px-4 py-3 cursor-pointer"
              aria-expanded={mobileTabOpen}
            >
              <div className="w-8 h-8 rounded-xl bg-brand-hover flex items-center justify-center text-white flex-shrink-0 [&>svg]:w-4 [&>svg]:h-4">
                {tabs.find((t) => t.key === currentView)?.icon}
              </div>
              <div className="flex-1 text-left">
                <p className="text-[10px] text-muted-foreground">
                  Current view
                </p>
                <p className="text-sm font-medium text-foreground">
                  {tabs.find((t) => t.key === currentView)?.label}
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${mobileTabOpen ? "rotate-180" : ""}`}
              />
            </button>
          </div>

          {mobileTabOpen && (
            <div className="absolute top-full left-0 right-0 mt-1 border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-900 overflow-hidden">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => {
                    changeView(tab.key);
                    setMobileTabOpen(false);
                  }}
                  className="flex items-center gap-3 w-full px-4 py-3 border-b last:border-b-0 border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 [&>svg]:w-4 [&>svg]:h-4 ${
                      currentView === tab.key
                        ? "bg-brand-hover text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                    }`}
                  >
                    {tab.icon}
                  </div>
                  <span
                    className={`text-sm ${
                      currentView === tab.key
                        ? "font-medium text-brand-hover dark:text-brand-soft"
                        : "text-foreground"
                    }`}
                  >
                    {tab.label}
                  </span>
                  {currentView === tab.key && (
                    <Check className="w-4 h-4 ml-auto text-brand-hover dark:text-brand-soft" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Shielded Networks Dropdown */}
        <div
          className="flex justify-end md:absolute md:top-6 md:right-6 z-50"
          ref={dropdownRef}
        >
          <Button
            size="icon"
            className="cursor-pointer bg-brand hover:bg-brand-hover text-white h-11 w-11 rounded-2xl shadow-lg"
            onClick={() => setOpen(!open)}
            title={t?.shieldedNetworks || "Shielded Networks"}
          >
            <Shield className="h-5 w-5" />
          </Button>
          {open && (
            <div className="absolute mt-2 right-0 bg-white shadow-lg rounded-lg dark:bg-slate-900 w-[160px] border border-slate-200 dark:border-slate-700">
              <ul className="w-[160px]">
                <li className="px-4 py-2 hover:bg-brand/20 dark:hover:bg-brand/30 rounded-md cursor-pointer w-[160px]">
                  <Link
                    href="https://namada.zechub.wiki"
                    className="block w-full h-full"
                    onClick={() => setOpen(false)}
                    target="_blank"
                  >
                    Namada
                  </Link>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* CODE PULSE */}
        {currentView === "codepulse" && (
          <div className="max-w-7xl mx-auto">
            <CodePulse />
          </div>
        )}

        {/* YOUTUBE SECTION - FULL */}
        {currentView === "youtube" && (
          <div className="space-y-8">
            {/* Persistent Selector Bar with real YouTube icons */}
            <div className="flex items-center bg-card border border-border rounded-2xl px-5 py-3 mb-6 shadow-sm">
              <div className="flex-1 flex items-center justify-center gap-3">
                {currentChannelIcon ? (
                  <img
                    src={currentChannelIcon}
                    alt={currentChannel}
                    className="w-8 h-8 rounded-2xl object-cover shadow-inner"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="w-8 h-8 bg-brand rounded-2xl flex items-center justify-center text-white text-xl font-medium shadow-inner">
                    {channelConfigs.find((c) => c.value === currentChannel)
                      ?.name[0] || "Y"}
                  </div>
                )}
                <div className="text-center">
                  <p className="text-[10px] uppercase tracking-[0.5px] font-medium text-muted-foreground">
                    CURRENT CHANNEL
                  </p>
                  <p className="text-xl font-semibold text-foreground">
                    {channelConfigs.find((c) => c.value === currentChannel)
                      ?.name || currentChannel}
                  </p>
                </div>
              </div>
              <Button
                onClick={() => {
                  setChannelModalOpen(true);
                  setChannelSearchTerm("");
                }}
                variant="outline"
                size="sm"
                className="h-9 px-5 text-sm whitespace-nowrap"
              >
                Change
              </Button>
            </div>

            {/* Channel Selection Modal with real icons */}
            {channelModalOpen && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setChannelModalOpen(false);
                }}
              >
                <div className="bg-card border border-border rounded-3xl w-full max-w-lg mx-4 max-h-[85vh] flex flex-col shadow-2xl">
                  <div className="px-6 py-5 border-b border-border flex items-center justify-between">
                    <h3 className="text-xl font-semibold">Select Channel</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setChannelModalOpen(false)}
                      className="h-9 w-9 p-0 text-2xl leading-none"
                    >
                      ✕
                    </Button>
                  </div>
                  <div className="p-6 pb-4 border-b border-border">
                    <input
                      type="text"
                      placeholder="Search channels..."
                      value={channelSearchTerm}
                      onChange={(e) => setChannelSearchTerm(e.target.value)}
                      className="w-full bg-background border border-border focus:border-brand rounded-2xl px-5 py-4 text-base placeholder:text-muted-foreground focus:outline-none"
                    />
                  </div>
                  <div className="flex-1 overflow-auto p-3">
                    {channelConfigs
                      .filter((ch) =>
                        ch.name
                          .toLowerCase()
                          .includes(channelSearchTerm.toLowerCase()),
                      )
                      .map((ch) => {
                        const chData = getChannelData(ch.value);
                        return (
                          <Button
                            key={ch.value}
                            variant={
                              currentChannel === ch.value
                                ? "secondary"
                                : "ghost"
                            }
                            className="w-full justify-start h-14 text-left mb-1 rounded-2xl"
                            onClick={() => {
                              setCurrentChannel(ch.value);
                              setChannelModalOpen(false);
                              setChannelSearchTerm("");
                            }}
                          >
                            <div className="flex items-center gap-4 w-full">
                              {chData.icon ? (
                                <img
                                  src={chData.icon}
                                  alt={ch.name}
                                  className="w-8 h-8 rounded-2xl object-cover"
                                />
                              ) : (
                                <div className="w-8 h-8 bg-brand rounded-2xl flex items-center justify-center text-white text-lg font-medium">
                                  {ch.name[0]}
                                </div>
                              )}
                              <span className="text-base font-medium">
                                {ch.name}
                              </span>
                            </div>
                          </Button>
                        );
                      })}
                  </div>
                  <div className="px-6 py-4 text-xs text-muted-foreground border-t border-border flex justify-center">
                    {channelConfigs.length} channels available
                  </div>
                </div>
              </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-card border border-border rounded-2xl p-6 text-center relative overflow-hidden flex flex-col items-center justify-center h-64 md:h-72">
                <Play className="absolute -bottom-12 -right-12 h-36 w-36 md:h-44 md:w-44 text-brand/30 dark:text-brand/10" />
                <p className="text-sm text-muted-foreground relative z-10">
                  {t?.totalVideos || "Total Videos"}
                </p>
                <p className="text-4xl md:text-5xl font-bold text-brand mt-3 relative z-10">
                  {totalVideos}
                </p>
              </div>
              <div className="bg-card border border-border rounded-2xl p-6 text-center relative overflow-hidden flex flex-col items-center justify-center h-64 md:h-72">
                <Eye className="absolute -bottom-12 -right-12 h-36 w-36 md:h-44 md:w-44 text-brand/30 dark:text-brand/10" />
                <p className="text-sm text-muted-foreground relative z-10">
                  {t?.totalViews || "Total Views"}
                </p>
                <p className="text-4xl md:text-5xl font-bold text-brand mt-3 relative z-10">
                  {formatViews(totalViews)}
                </p>
              </div>
              <div className="bg-card border border-border rounded-2xl p-6 overflow-hidden flex flex-col h-64 md:h-72">
                <p className="text-sm text-muted-foreground mb-3">
                  {t?.mostViewed || "Most Viewed"}
                </p>
                {mostViewed.video_id && (
                  <div className="flex-1 bg-black rounded-2xl overflow-hidden mb-3 relative">
                    <LiteYouTube
                      videoId={mostViewed.video_id}
                      title={mostViewed.title}
                      className="absolute top-0 left-0 w-full h-full"
                    />
                  </div>
                )}
                <p className="text-base font-medium truncate">
                  {mostViewed.title || "—"}
                </p>
                <p className="text-brand font-bold">
                  {formatViews(mostViewed.views || 0)}{" "}
                  {t?.viewsSuffix || "views"}
                </p>
              </div>
            </div>

            {/* Search */}
            <div className="max-w-md mx-auto">
              <input
                type="text"
                placeholder={t?.searchPlaceholder || "Search videos..."}
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-brand dark:bg-slate-700"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* SUB-TABS */}
            <div className="flex justify-center">
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 rounded-3xl p-1 shadow-inner flex-wrap">
                <Button
                  variant="ghost"
                  className={`cursor-pointer px-6 py-2.5 md:px-8 md:py-3 rounded-3xl font-medium transition-all text-sm md:text-base ${subView === "top" ? "bg-brand-hover text-white shadow-sm" : "hover:bg-brand/10 dark:hover:bg-brand/20"}`}
                  onClick={() => {
                    setSubView("top");
                    setLatestSortByViews(false);
                  }}
                >
                  {t?.top15ByViews || "Top 15 by Views"}
                </Button>
                <Button
                  variant="ghost"
                  className={`cursor-pointer px-6 py-2.5 md:px-8 md:py-3 rounded-3xl font-medium transition-all text-sm md:text-base ${subView === "latest" ? "bg-brand-hover text-white shadow-sm" : "hover:bg-brand/10 dark:hover:bg-brand/20"}`}
                  onClick={() => setSubView("latest")}
                >
                  {t?.latest15Videos || "Latest 15 Videos"}
                </Button>
              </div>
            </div>

            {/* SORT BUTTON */}
            {subView === "latest" && (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setLatestSortByViews(!latestSortByViews)}
                  className="cursor-pointer px-6 py-2 text-sm"
                >
                  {latestSortByViews
                    ? t?.sortByNewest || "↩ Sort by Newest"
                    : t?.sortByViews || "↑ Sort by Views"}
                </Button>
              </div>
            )}

            {/* Video List */}
            <div className="bg-card border border-border rounded-3xl p-6 md:p-8">
              <h2 className="text-xl md:text-2xl font-semibold mb-8 text-center">
                {subView === "top"
                  ? t?.top15VideosByViews || "Top 15 Videos by Views"
                  : latestSortByViews
                    ? t?.latest15VideosSortedByViews ||
                      "Latest 15 Videos (Sorted by Views)"
                    : t?.latest15Videos || "Latest 15 Videos"}
              </h2>
              <div className="space-y-5 md:space-y-6">
                {displayedVideos.map((video: any) => (
                  <div
                    key={video.video_id}
                    className="flex items-center gap-4 md:gap-6 group"
                  >
                    <a
                      href={`https://youtube.com/watch?v=${video.video_id}`}
                      target="_blank"
                      rel="noopener"
                      className="flex-shrink-0"
                    >
                      <img
                        src={`https://i.ytimg.com/vi/${video.video_id}/hqdefault.jpg`}
                        alt={video.title}
                        className="w-16 h-10 md:w-20 md:h-14 object-cover rounded-xl shadow-sm border border-slate-200 dark:border-slate-700"
                      />
                    </a>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between text-sm mb-1.5">
                        <span className="font-medium truncate pr-4 text-sm md:text-base">
                          {video.title}
                        </span>
                        <span className="font-mono text-brand font-semibold text-xs md:text-sm">
                          {formatViews(video.views || 0)}
                        </span>
                      </div>
                      <div className="h-4 md:h-5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-brand to-brand-hover transition-all group-hover:brightness-110"
                          style={{
                            width: `${Math.max(((video.views || 0) / maxDisplayedViews) * 100, 8)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* OTHER SECTIONS */}
        {currentView === "dashboard" && (
          <>
            {selectedCrypto === "zcash" && (
              <ZcashChart
                divChartRef={divChartRef}
                handleSaveToPng={handleSaveToPng}
              />
            )}
            {selectedCrypto === "namada" && (
              <NamadaChart
                divChartRef={divChartRef}
                handleSaveToPng={handleSaveToPng}
              />
            )}
            {selectedCrypto === "penumbra" && (
              <PenumbraChart divChartRef={divChartRef} />
            )}
          </>
        )}

        {currentView === "price" && (
          <div className="relative max-w-7xl mx-auto overflow-hidden rounded-2xl">
            <PriceTrend background />
            <div className="relative z-10">
              <PriceTrend />
            </div>
          </div>
        )}

        {currentView === "proposals" && <ProposalsList />}
        {currentView === "zcg" && <ZCGDashboard zipsData={zipsData} />}
      </div>
    </div>
  );
};

export default Dashboard;
