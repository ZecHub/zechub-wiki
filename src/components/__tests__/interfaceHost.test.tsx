import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { InterfaceBoundary } from "@/components/InterfaceBoundary";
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

const labels: ShellLabels = {
  close: "Close",
  minimize: "Minimize",
  maximize: "Maximize",
  restore: "Restore",
  workspace: "Workspace",
  wiki: "ZecHub Wiki",
  myPath: "My Path",
  home: "Home",
  start: "Start",
  wallets: "Wallets",
  use: "Use",
  learn: "Learn",
  build: "Build",
  ecosystem: "Ecosystem",
  library: "Library",
  network: "Network",
  donate: "Donate",
  contribute: "Contribute",
  settings: "Settings",
  tutorials: "Tutorials",
  visualizers: "Visualizers",
  hackathon: "Hackathon",
  ambassadors: "Ambassadors",
  developers: "Developers",
  merchantMap: "Merchant map",
  brand: "Brand",
  privacy: "Privacy",
  github: "GitHub",
  search: "Search",
  launchpad: "Launchpad",
  pages: "Pages",
};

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

  it("never activates a destination id", () => {
    renderHost("workspace");
    expect(screen.queryByTestId("shell")).toBeNull();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("skips the shell for an embed route", () => {
    renderHost("desktop", { isEmbed: true, routeType: "embed" });
    expect(screen.queryByTestId("shell")).toBeNull();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("renders the bare children when the shell throws", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    function Throw(): never {
      throw new Error("shell failed");
    }
    render(
      <InterfaceBoundary fallback={<span>fallback content</span>}>
        <Throw />
      </InterfaceBoundary>,
    );
    expect(screen.getByText("fallback content")).toBeInTheDocument();
    spy.mockRestore();
  });
});
