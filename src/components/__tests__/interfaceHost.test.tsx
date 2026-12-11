import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { InterfaceHost } from "@/components/InterfaceHost";
import { INTERFACE_KEY } from "@/lib/interfaces";
import { SHELLS } from "@/components/shells";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

jest.mock("@/components/desktop/desktop-shell", () => ({
  DesktopShell: ({
    children,
    onSwitch,
  }: {
    children: ReactNode;
    onSwitch: (id: string) => void;
  }) =>
    require("react").createElement(
      "div",
      { "data-testid": "shell" },
      require("react").createElement(
        "button",
        { "data-testid": "switch", onClick: () => onSwitch("classic") },
        "switch",
      ),
      children,
    ),
}));

const labels: Record<string, string> = {};

function renderHost(initialInterface: string, options: { isEmbed?: boolean; routeType?: "static" | "embed" } = {}) {
  return render(
    <InterfaceHost
      locale="en"
      initialInterface={initialInterface}
      routeType={options.routeType ?? "static"}
      labels={labels}
      searchItems={[]}
      isEmbed={options.isEmbed}
    >
      <span>page content</span>
    </InterfaceHost>,
  );
}

describe("InterfaceHost", () => {
  beforeEach(() => {
    document.documentElement.removeAttribute("data-interface");
    document.cookie = `${INTERFACE_KEY}=; max-age=0; path=/`;
  });

  it("renders a skin without the shell", () => {
    renderHost("classic");
    expect(screen.queryByTestId("shell")).toBeNull();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("wraps children in the shell for the desktop interface", () => {
    renderHost("desktop");
    expect(screen.getByTestId("shell")).toBeInTheDocument();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("skips the shell for an embed route", () => {
    renderHost("desktop", { isEmbed: true, routeType: "embed" });
    expect(screen.queryByTestId("shell")).toBeNull();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("lets the shell switch through the host", () => {
    renderHost("desktop");
    fireEvent.click(screen.getByTestId("switch"));
    expect(document.documentElement.hasAttribute("data-interface")).toBe(false);
    expect(document.cookie).toContain(`${INTERFACE_KEY}=classic`);
  });

  it("registers a component for every shell interface", () => {
    expect(Object.keys(SHELLS)).toContain("desktop");
  });
});
