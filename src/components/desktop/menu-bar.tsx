"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BookOpen,
  Check,
  Compass,
  Globe2,
  Laptop,
  LayoutGrid,
  Monitor,
  Type,
} from "lucide-react";
import { usePathname, useRouter as useIntlRouter } from "@/i18n/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/UI/dropdown-menu";
import {
  INTERFACES,
  applyInterface,
  type ShellLabels,
} from "@/lib/interfaces";
import { saveInterfacePreference } from "@/lib/interfacePreference";
import { cn } from "@/lib/util";
import { MagnifierIcon } from "./animated-icons/magnifier-icon";
import { MoonIcon } from "./animated-icons/moon-icon";
import { PaintIcon } from "./animated-icons/paint-icon";
import { SunIcon } from "./animated-icons/sun-icon";
import { MenuBarClock } from "./clock";
import { DesktopPriceTicker } from "./price-ticker";

type MenuItem = {
  label: string;
  href?: string;
  external?: boolean;
  action?: () => void;
};

type MenuBarProps = {
  section: string;
  locale: string;
  labels: ShellLabels;
  onNavigate: (href: string) => void;
  onSearch: () => void;
  onLaunchpad: () => void;
};

function MenuButton({
  label,
  items,
  onNavigate,
}: {
  label: string;
  items: readonly MenuItem[];
  onNavigate: (href: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="rounded px-1.5 py-1 capitalize text-desktop-vault-muted transition-colors hover:bg-black/5 hover:text-desktop-vault-text data-[state=open]:bg-black/5 data-[state=open]:text-desktop-vault-text dark:hover:bg-white/10 dark:data-[state=open]:bg-white/10"
        >
          {label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-52 border-desktop-line bg-desktop-paper text-desktop-ink"
      >
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            onSelect={() => {
              if (item.action) item.action();
              else if (item.href && item.external)
                window.open(item.href, "_blank", "noreferrer");
              else if (item.href) onNavigate(item.href);
            }}
            className="text-xs capitalize text-desktop-ink focus:bg-desktop-paper-2 data-[highlighted]:bg-desktop-paper-2"
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const LANGUAGES = [
  { code: "", label: "English" },
  { code: "it", label: "Italiano" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" },
  { code: "pt", label: "Português" },
  { code: "ar", label: "العربية" },
  { code: "fa", label: "فارسی" },
  { code: "zh", label: "中文" },
  { code: "hi", label: "हिन्दी" },
  { code: "ru", label: "Русский" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "tr", label: "Türkçe" },
  { code: "uk", label: "Українська" },
  { code: "sw", label: "Kiswahili" },
  { code: "yo", label: "Yorùbá" },
  { code: "ig", label: "Igbo" },
  { code: "ak", label: "Akan" },
  { code: "ee", label: "Eʋegbe" },
  { code: "id", label: "Indonesia" },
  { code: "el", label: "Ελληνικά" },
] as const;

function LanguageMenu({ locale }: { locale: string }) {
  const pathname = usePathname();
  const router = useIntlRouter();
  const current = locale.toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Language"
          className="hidden h-6 items-center gap-1.5 rounded-md px-1.5 text-desktop-vault-muted transition-colors hover:bg-black/5 hover:text-desktop-vault-text data-[state=open]:bg-black/5 data-[state=open]:text-desktop-vault-text dark:hover:bg-white/10 dark:data-[state=open]:bg-white/10 min-[640px]:flex"
        >
          <Globe2 className="h-3.5 w-3.5" />
          <span className="font-[family-name:var(--font-desktop-mono)] text-[8px] uppercase tracking-[0.08em]">
            {current}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[70vh] w-56 overflow-y-auto border-desktop-line bg-desktop-paper text-desktop-ink"
      >
        <DropdownMenuLabel>Language</DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-desktop-line" />
        {LANGUAGES.map((language) => (
          <DropdownMenuItem
            key={language.code || "en"}
            onSelect={() =>
              router.replace(pathname, { locale: language.code || "en" })
            }
            className="text-xs capitalize text-desktop-ink focus:bg-desktop-paper-2 data-[highlighted]:bg-desktop-paper-2"
          >
            <span
              className={
                language.code === locale ||
                (!language.code && locale === "en")
                  ? "font-medium text-desktop-ink"
                  : "text-desktop-muted"
              }
            >
              {language.label}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ControlCenter() {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const options = [
    { value: "light", label: "Paper", icon: SunIcon },
    { value: "dark", label: "Vault", icon: MoonIcon },
    { value: "system", label: "System", icon: Monitor },
  ] as const;
  const interfaceIcons = {
    classic: LayoutGrid,
    reader: BookOpen,
    text: Type,
    desktop: Laptop,
  } as const;

  const chooseInterface = (id: string) => {
    if (id === "desktop") return;
    applyInterface(id);
    saveInterfacePreference(id);
    router.refresh();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Control Center"
          className="flex h-6 w-6 items-center justify-center rounded-md text-desktop-vault-muted transition-colors hover:bg-black/5 hover:text-desktop-vault-text data-[state=open]:bg-black/5 data-[state=open]:text-desktop-vault-text dark:hover:bg-white/10 dark:data-[state=open]:bg-white/10"
        >
          <PaintIcon size={14} className="h-3.5 w-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-72 border-desktop-line bg-desktop-paper p-3 text-desktop-ink"
      >
        <DropdownMenuLabel className="px-0 pt-0">
          Control Center
        </DropdownMenuLabel>
        <p className="font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.12em] text-desktop-muted">
          Theme
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-desktop-line bg-desktop-paper-2 p-1">
          {options.map((option) => {
            const Icon = option.icon;
            const selected = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-md px-1 py-2 text-[10px] text-desktop-muted transition-colors",
                  selected
                    ? "bg-desktop-gold text-desktop-gold-ink"
                    : "hover:bg-desktop-paper hover:text-desktop-ink",
                )}
              >
                <Icon size={13} className="h-3.5 w-3.5" />
                {option.label}
                {selected ? <Check className="h-3 w-3" /> : null}
              </button>
            );
          })}
        </div>
        <DropdownMenuSeparator className="my-3 bg-desktop-line" />
        <p className="font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.12em] text-desktop-muted">
          Interface
        </p>
        <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-desktop-line bg-desktop-paper-2 p-1">
          {INTERFACES.map((option) => {
            const Icon = interfaceIcons[option.id as keyof typeof interfaceIcons] ?? LayoutGrid;
            const selected = option.id === "desktop";
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => chooseInterface(option.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2 py-2 text-[10px] text-desktop-muted transition-colors",
                  selected
                    ? "bg-desktop-gold text-desktop-gold-ink"
                    : "hover:bg-desktop-paper hover:text-desktop-ink",
                )}
              >
                <Icon size={12} className="h-3.5 w-3.5" />
                <span className="truncate">{option.name}</span>
                {selected ? <Check className="ml-auto h-3 w-3" /> : null}
              </button>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MenuBar({
  section,
  locale,
  labels,
  onNavigate,
  onSearch,
  onLaunchpad,
}: MenuBarProps) {
  const pathname = usePathname();
  const myPathActive =
    pathname === "/my-path" || pathname.startsWith("/my-path/");
  const menus: readonly { label: string; items: readonly MenuItem[] }[] = [
    {
      label: "Wiki",
      items: [
        { label: labels.home, href: "/" },
        { label: labels.start, href: "/start-here" },
        { label: labels.wallets, href: "/wallets" },
        { label: labels.library, href: "/sitemap" },
      ],
    },
    {
      label: "Sections",
      items: [
        { label: labels.use, href: "/using-zcash" },
        { label: labels.learn, href: "/zcash-tech" },
        { label: labels.build, href: "/developers" },
        { label: labels.ecosystem, href: "/zcash-community" },
      ],
    },
    {
      label: "Go",
      items: [
        { label: labels.search, action: onSearch },
        { label: labels.launchpad, action: onLaunchpad },
        { label: "Dashboard", href: "/dashboard" },
        { label: labels.myPath, href: "/my-path" },
        { label: labels.network, href: "/network" },
        { label: labels.donate, href: "/donation" },
        { label: labels.tutorials, href: "/zechub-tutorial" },
        { label: labels.visualizers, href: "/visualizer" },
        { label: labels.hackathon, href: "/hackathon" },
        { label: labels.ambassadors, href: "/zcash-global-ambassadors" },
        { label: labels.developers, href: "/developers" },
        { label: labels.merchantMap, href: "/map" },
        { label: labels.brand, href: "/zcash-organizations/brand" },
        { label: labels.privacy, href: "/privacy" },
      ],
    },
    {
      label: "Help",
      items: [
        { label: "Open zechub.wiki", href: "https://zechub.wiki", external: true },
        { label: "Bounties", href: "https://bounties.zechub.wiki/", external: true },
        { label: "My Bounties", href: "https://bounties.zechub.wiki/my-bounties", external: true },
        { label: "Shop", href: "https://zechub.store", external: true },
        { label: "ZKAV Club", href: "https://zkav.club", external: true },
        { label: "Free2Z", href: "https://free2z.cash", external: true },
        { label: "Pay with Zcash", href: "https://paywithz.cash", external: true },
        { label: "ZecMap", href: "https://zecmap.com", external: true },
        { label: "YouTube", href: "https://www.youtube.com/channel/UC3-KM00kjCUheRzO5cq3PAA", external: true },
        { label: "X", href: "https://x.com/zechub", external: true },
        { label: labels.contribute, href: "/contribute" },
        { label: labels.github, href: "https://github.com/ZecHub/zechub", external: true },
      ],
    },
  ];

  return (
    <header className="absolute inset-x-0 top-0 z-50 flex h-[30px] items-center gap-3 border-b border-desktop-vault-line bg-desktop-vault/95 px-3 text-[11px] text-desktop-vault-text backdrop-blur-xl">
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="flex shrink-0 items-center gap-2 font-semibold tracking-[-0.01em] transition-opacity hover:opacity-80"
      >
        <Image
          src="/brand/zechub-logo-white.png"
          alt=""
          width={18}
          height={18}
          loading="eager"
          className="h-[18px] w-[18px] rounded-full invert dark:invert-0"
        />
        ZecHub
      </button>

      <div className="hidden items-center gap-0.5 min-[1024px]:flex">
        {menus.map((menu) => (
          <MenuButton
            key={menu.label}
            label={menu.label}
            items={menu.items}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      <span className="hidden text-desktop-vault-muted min-[1024px]:inline">/</span>
      <span className="hidden max-w-[180px] truncate font-[family-name:var(--font-desktop-mono)] text-[9px] uppercase tracking-[0.1em] text-desktop-vault-muted min-[1024px]:inline">
        {section}
      </span>

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => onNavigate("/my-path")}
          aria-label={labels.myPath}
          className={cn(
            "flex h-6 items-center gap-1.5 rounded-md px-1.5 text-desktop-vault-muted transition-colors hover:bg-black/5 hover:text-desktop-vault-text dark:hover:bg-white/10",
            myPathActive && "bg-black/5 text-desktop-vault-text dark:bg-white/10",
          )}
        >
          <Compass className="h-3.5 w-3.5" />
          <span className="hidden font-[family-name:var(--font-desktop-mono)] text-[8px] uppercase tracking-[0.08em] min-[1100px]:inline">
            {labels.myPath}
          </span>
        </button>
        <button
          type="button"
          onClick={onSearch}
          className="flex h-6 items-center gap-1.5 rounded-md px-2 text-desktop-vault-muted transition-colors hover:bg-black/5 hover:text-desktop-vault-text dark:hover:bg-white/10"
        >
          <MagnifierIcon size={12} />
          <span className="min-[640px]:inline">{labels.search}</span>
          <kbd className="hidden rounded border border-desktop-vault-line px-1 py-0.5 font-[family-name:var(--font-desktop-mono)] text-[8px] min-[640px]:inline">
            ⌘K
          </kbd>
        </button>
        <DesktopPriceTicker />
        <LanguageMenu locale={locale} />
        <ControlCenter />
        <button
          type="button"
          onClick={() => onNavigate("/donation")}
          className="hidden h-6 items-center rounded-full bg-desktop-gold px-2.5 text-[9px] font-medium text-desktop-gold-ink transition-opacity hover:opacity-90 min-[640px]:flex"
        >
          {labels.donate}
        </button>
        <MenuBarClock />
      </div>
    </header>
  );
}
