import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { InterfaceHost } from "@/components/InterfaceHost";
import type { ShellLabels } from "@/lib/interfaces";

jest.mock("@/components/desktop/desktop-shell", () => ({
  DesktopShell: ({ children }: { children: ReactNode }) =>
    require("react").createElement(
      "div",
      { "data-testid": "shell" },
      children,
    ),
}));

const labels = {} as ShellLabels;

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
});
