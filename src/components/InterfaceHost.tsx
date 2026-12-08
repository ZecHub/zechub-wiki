import { InterfaceBoundary } from "@/components/InterfaceBoundary";
import { SHELLS } from "@/components/desktop/shells";
import {
  DEFAULT_INTERFACE,
  getInterface,
  isShellInterface,
  type RouteType,
  type ShellLabels,
} from "@/lib/interfaces";
import type { Searcher } from "@/types";

type InterfaceHostProps = {
  children: React.ReactNode;
  locale: string;
  initialInterface: string;
  routeType: RouteType | "unknown";
  labels: ShellLabels;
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

  const Shell = SHELLS[active.shell];

  return (
    <InterfaceBoundary fallback={children}>
      <Shell
        locale={locale}
        routeType={routeType}
        labels={labels}
        searchItems={searchItems}
      >
        {children}
      </Shell>
    </InterfaceBoundary>
  );
}
