"use client";

import type { ComponentType } from "react";
import type { ShellId, ShellProps } from "@/lib/interfaces";
import { DesktopShell } from "@/components/desktop/desktop-shell";

export const SHELLS: Record<ShellId, ComponentType<ShellProps>> = {
  desktop: DesktopShell,
};
