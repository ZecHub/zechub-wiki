"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRouter as useNextRouter } from "next/navigation";
import {
  usePathname,
  useRouter as useIntlRouter,
} from "@/i18n/navigation";
import { applyInterface, type ShellProps } from "@/lib/interfaces";
import { saveInterfacePreference } from "@/lib/interfacePreference";
import { cn } from "@/lib/util";
import { DesktopWallpaper } from "./desktop-wallpaper";
import { Dock } from "./dock";
import { Launchpad } from "./launchpad";
import { MenuBar } from "./menu-bar";
import { getActiveSection } from "./sections";
import { Spotlight } from "./spotlight";
import { WindowFrame } from "./window-frame";

type WindowMode = "open" | "minimized" | "maximized";

export function DesktopShell({
  children,
  locale,
  labels,
  routeType,
  searchItems,
}: ShellProps) {
  const pathname = usePathname();
  const intlRouter = useIntlRouter();
  const nextRouter = useNextRouter();
  const [windowMode, setWindowMode] = useState<WindowMode>("open");
  const [launchpadOpen, setLaunchpadOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [title, setTitle] = useState(labels.wiki);
  const section = getActiveSection(pathname);
  const isMyPath = pathname === "/my-path" || pathname.startsWith("/my-path/");
  const sectionLabel = isMyPath
    ? labels.myPath
    : section
      ? labels[section.label]
      : labels.wiki;
  const hidden = windowMode === "minimized";
  const maximized = windowMode === "maximized";

  useEffect(() => {
    setTitle(document.title || labels.wiki);
  }, [pathname, labels.wiki]);

  const openWindow = useCallback(() => setWindowMode("open"), []);
  const closeLaunchpad = useCallback(() => setLaunchpadOpen(false), []);
  const closeSpotlight = useCallback(() => setSpotlightOpen(false), []);
  const navigate = useCallback(
    (href: string) => {
      setLaunchpadOpen(false);
      setSpotlightOpen(false);
      setWindowMode("open");
      intlRouter.push(href);
    },
    [intlRouter],
  );
  const close = useCallback(() => {
    applyInterface("classic");
    saveInterfacePreference("classic");
    nextRouter.refresh();
  }, [nextRouter]);
  const openSearch = useCallback(() => {
    setLaunchpadOpen(false);
    setSpotlightOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setLaunchpadOpen(false);
        setSpotlightOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      data-desktop-shell
      data-route-type={routeType}
      className="desktop-root relative h-dvh overflow-hidden bg-desktop-vault text-desktop-vault-text"
    >
      <DesktopWallpaper
        showWidgets={hidden}
        onOpen={openWindow}
        labels={labels}
      />
      <MenuBar
        section={sectionLabel}
        locale={locale}
        labels={labels}
        onNavigate={navigate}
        onSearch={openSearch}
        onLaunchpad={() => setLaunchpadOpen(true)}
      />
      <motion.div
        className={cn("desktop-window", maximized && "is-maximized")}
        initial={{ opacity: 0, scale: 0.98, y: 10 }}
        animate={
          hidden
            ? { opacity: 0, scale: 0.95, y: 18 }
            : { opacity: 1, scale: 1, y: 0 }
        }
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        style={{ pointerEvents: hidden ? "none" : "auto" }}
      >
        <WindowFrame
          title={sectionLabel}
          subtitle={title}
          labels={labels}
          mode={windowMode}
          onClose={close}
          onMinimize={() => setWindowMode("minimized")}
          onMaximize={() =>
            setWindowMode((current) =>
              current === "maximized" ? "open" : "maximized",
            )
          }
        >
          {children}
        </WindowFrame>
      </motion.div>
      <Dock
        pathname={pathname}
        labels={labels}
        onOpen={openWindow}
        onLaunchpad={() => setLaunchpadOpen(true)}
      />
      <Launchpad
        open={launchpadOpen}
        labels={labels}
        onClose={closeLaunchpad}
        onNavigate={navigate}
        onSearch={openSearch}
      />
      <Spotlight
        open={spotlightOpen}
        items={searchItems}
        labels={labels}
        onClose={closeSpotlight}
        onNavigate={navigate}
      />
    </div>
  );
}
