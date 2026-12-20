"use client";

import { useCallback, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ShellId, ShellProps } from "@/lib/interfaces";
import { applyInterface } from "@/lib/interfaces";
import { saveInterfacePreference } from "@/lib/interfacePreference";
import { SHELLS } from "@/components/shells";

type ShellSlotProps = Omit<ShellProps, "children" | "onSwitch"> & {
  shellId: ShellId;
  children: ReactNode;
};

export function ShellSlot({
  shellId,
  children,
  ...props
}: ShellSlotProps) {
  const router = useRouter();
  const onSwitch = useCallback(
    (id: string) => {
      applyInterface(id);
      saveInterfacePreference(id);
      router.refresh();
    },
    [router],
  );

  const Shell = SHELLS[shellId];

  return (
    <Shell {...props} onSwitch={onSwitch}>
      {children}
    </Shell>
  );
}
