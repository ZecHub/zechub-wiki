import { useEffect } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { DesktopShell } from "@/components/desktop/desktop-shell";
import { INTERFACE_KEY, type ShellLabels } from "@/lib/interfaces";

const mockRefresh = jest.fn();
const mockPush = jest.fn();
let mockPathname = "/governance-howto";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

jest.mock("@/i18n/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
    require("react").createElement("a", { href, ...props }, children),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) =>
    require("react").createElement("img", props),
}));

jest.mock("@/components/desktop/clock", () => ({
  DesktopClock: () => null,
  MenuBarClock: () => null,
}));

jest.mock("@/lib/interfaceRoutes", () => ({
  manifest: {
    counts: { contentPages: 247, explicitPages: 62, locales: 23 },
    contentSections: ["guides", "using-zcash"],
  },
}));

const labels = {
  close: "Close",
  wiki: "ZecHub Wiki",
  search: "Search",
} as ShellLabels;

function clearCookie() {
  document.cookie = `${INTERFACE_KEY}=; max-age=0; path=/`;
}

function renderShell(children: React.ReactNode = <span>page content</span>) {
  return render(
    <DesktopShell
      locale="en"
      labels={labels}
      routeType="static"
      searchItems={[]}
    >
      {children}
    </DesktopShell>,
  );
}

describe("DesktopShell", () => {
  beforeEach(() => {
    mockRefresh.mockClear();
    mockPush.mockClear();
    mockPathname = "/governance-howto";
    localStorage.clear();
    clearCookie();
    document.documentElement.setAttribute("data-interface", "desktop");
    document.title = "Governance";
  });

  it("renders the wiki children in the desktop window without an iframe", () => {
    renderShell();
    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
    expect(document.querySelector("[data-desktop-shell]")).toHaveAttribute(
      "data-route-type",
      "static",
    );
  });

  it("writes the classic cookie and refreshes when the window closes", () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(document.documentElement.hasAttribute("data-interface")).toBe(false);
    expect(localStorage.getItem(INTERFACE_KEY)).toBe("classic");
    expect(document.cookie).toContain(`${INTERFACE_KEY}=classic`);
  });

  it("does not remount the page tree when the pathname changes", () => {
    const mounted = jest.fn();
    function Child() {
      useEffect(() => {
        mounted();
      }, []);
      return <span>page content</span>;
    }
    const { rerender } = renderShell(<Child />);
    expect(mounted).toHaveBeenCalledTimes(1);
    mockPathname = "/dao";
    rerender(
      <DesktopShell
        locale="en"
        labels={labels}
        routeType="static"
        searchItems={[]}
      >
        <Child />
      </DesktopShell>,
    );
    expect(mounted).toHaveBeenCalledTimes(1);
  });
});
