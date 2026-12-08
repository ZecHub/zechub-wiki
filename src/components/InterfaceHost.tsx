import { InterfaceBoundary } from "@/components/InterfaceBoundary";
import { ShellSlot } from "@/components/ShellSlot";
import {
  DEFAULT_INTERFACE,
  getInterface,
  isShellInterface,
  type RouteType,
} from "@/lib/interfaces";
import type { Searcher } from "@/types";

type InterfaceHostProps = {
  children: React.ReactNode;
  locale: string;
  initialInterface: string;
  routeType: RouteType | "unknown";
  labels: Record<string, string>;
  searchItems: readonly Searcher[];
  isEmbed?: boolean;
};

export function InterfaceHost({
  children,
  locale,
  initialInterface,
  routeType,
  labels,
  searchItems,
  isEmbed = false,
}: InterfaceHostProps) {
  const active =
    getInterface(initialInterface) ?? getInterface(DEFAULT_INTERFACE);

  if (isEmbed || routeType === "embed" || !active || !isShellInterface(active)) {
    return <>{children}</>;
  }

  const supported =
    active.supports === "all" ||
    (routeType !== "unknown" && active.supports.includes(routeType));

  if (!supported) {
    return <>{children}</>;
  }

  return (
    <InterfaceBoundary fallback={children}>
      <ShellSlot
        shellId={active.shell}
        locale={locale}
        routeType={routeType}
        labels={labels}
        searchItems={searchItems}
      >
        {children}
      </ShellSlot>
    </InterfaceBoundary>
  );
}
