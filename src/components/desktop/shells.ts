import type { ComponentType } from "react";
import type { ShellId, ShellProps } from "@/lib/interfaces";
import { DesktopShell } from "./desktop-shell";

export const SHELLS: Record<ShellId, ComponentType<ShellProps>> = {
  desktop: DesktopShell,
};
