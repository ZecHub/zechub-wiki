"use client";

import type { ComponentType } from "react";
import BookIcon from "./animated-icons/book-icon";
import ChartLineIcon from "./animated-icons/chart-line-icon";
import CodeIcon from "./animated-icons/code-icon";
import GearIcon from "./animated-icons/gear-icon";
import GlobeIcon from "./animated-icons/globe-icon";
import HandHeartIcon from "./animated-icons/hand-heart-icon";
import HomeIcon from "./animated-icons/home-icon";
import LayoutDashboardIcon from "./animated-icons/layout-dashboard-icon";
import PenIcon from "./animated-icons/pen-icon";
import RocketIcon from "./animated-icons/rocket-icon";
import { SendIcon } from "./animated-icons/send-icon";
import Stack3Icon from "./animated-icons/stack-3-icon";
import { WalletIcon } from "./animated-icons/wallet-icon";
import { cn } from "@/lib/util";

export type DesktopIconKind =
  | "home"
  | "start"
  | "wallets"
  | "use"
  | "learn"
  | "build"
  | "ecosystem"
  | "library"
  | "network"
  | "donate"
  | "contribute"
  | "settings";

export type AppIconKind = DesktopIconKind | "launchpad";

type AnimatedIcon = ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
  "aria-hidden"?: boolean;
}>;

const strokeWidths: Partial<Record<AppIconKind, number>> = {
  start: 3,
  learn: 6.8,
  ecosystem: 6.8,
  contribute: 3,
  settings: 3,
};

const icons: Record<AppIconKind, AnimatedIcon> = {
  home: HomeIcon,
  start: RocketIcon,
  wallets: WalletIcon,
  use: SendIcon,
  learn: BookIcon,
  build: CodeIcon,
  ecosystem: GlobeIcon,
  library: Stack3Icon,
  network: ChartLineIcon,
  donate: HandHeartIcon,
  contribute: PenIcon,
  settings: GearIcon,
  launchpad: LayoutDashboardIcon,
};

export function AppIcon({
  kind,
  className,
  size = 18,
}: {
  kind: AppIconKind;
  className?: string;
  size?: number;
}) {
  const Icon = icons[kind];
  return (
    <Icon
      size={size}
      strokeWidth={strokeWidths[kind] ?? 1.7}
      className={cn("h-[18px] w-[18px] text-[#14130f]", className)}
      aria-hidden={true}
    />
  );
}
