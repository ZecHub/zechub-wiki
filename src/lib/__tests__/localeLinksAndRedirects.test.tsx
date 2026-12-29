import React from "react";
import { act, render, screen } from "@testing-library/react";

// Mark links rendered through @/i18n/navigation so any fallback to unlocalized
// next/link is immediately caught by the test.
const mockRedirect = jest.fn();

jest.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, ...rest }: any) => (
    <a href={href} data-localized-link="true" {...rest}>
      {children}
    </a>
  ),
  redirect: (...args: any[]) => mockRedirect(...args),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href, ...rest }: any) => (
    <a href={href} data-localized-link="false" {...rest}>
      {children}
    </a>
  ),
}));

jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("next/navigation redirect drops the active locale");
  }),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));

jest.mock("@/hooks/useInMobile", () => ({
  useInMobile: () => false,
}));

jest.mock("@/lib/helpers", () => ({
  genMetadata: () => ({}),
  getBanner: () => "",
}));

jest.mock("@/lib/chart/helpers", () => ({
  getBlockchainData: jest.fn().mockResolvedValue(null),
  getZecPrice: jest.fn().mockResolvedValue(null),
  getShieldedTxCount: jest.fn().mockResolvedValue([]),
}));

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock("remark-gfm", () => ({ __esModule: true, default: () => {} }));
jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}));

import DonationBtn from "@/components/UI/DonationBtn";
import WalletList from "@/components/Wallet/WalletList";
import { ZcashMetrics } from "@/components/Charts/Zcash/ZcashMetrics/ZcashMetrics";
import DesktopWalletsPage from "@/app/[locale]/desktop-wallets/page";
import HardwareWalletsPage from "@/app/[locale]/hardware-wallets/page";
import MobileWalletsPage from "@/app/[locale]/mobile-wallets/page";
import WebWalletsPage from "@/app/[locale]/web-wallets/page";

describe("locale-aware internal links and wallet redirects", () => {
  beforeEach(() => {
    mockRedirect.mockReset();
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({}),
    })) as any;
  });

  it("renders DonationBtn through the locale-aware Link", () => {
    render(<DonationBtn />);
    const link = screen.getByRole("link", { name: "Donate" });
    expect(link).toHaveAttribute("href", "/donation");
    expect(link).toHaveAttribute("data-localized-link", "true");
  });

  it("renders the WalletList Read view link through the locale-aware Link", async () => {
    await act(async () => {
      render(<WalletList allWallets={[]} />);
    });
    const link = screen.getByRole("link", { name: /read view/i });
    expect(link).toHaveAttribute("href", "/using-zcash/wallets");
    expect(link).toHaveAttribute("data-localized-link", "true");
  });

  it("renders the ZcashMetrics Chain State Explorer link through the locale-aware Link", async () => {
    await act(async () => {
      render(<ZcashMetrics />);
    });
    const link = screen.getByRole("link", { name: /chain state explorer/i });
    expect(link).toHaveAttribute("href", "/chain-stats");
    expect(link).toHaveAttribute("data-localized-link", "true");
  });

  it.each([
    ["desktop-wallets", DesktopWalletsPage, "/wallets?device=Desktop"],
    ["hardware-wallets", HardwareWalletsPage, "/wallets?device=Hardware"],
    ["mobile-wallets", MobileWalletsPage, "/wallets?device=Mobile"],
    ["web-wallets", WebWalletsPage, "/wallets?device=Web"],
  ])(
    "preserves the active locale when redirecting /%s",
    async (_name, PageComponent, expectedHref) => {
      await PageComponent({ params: Promise.resolve({ locale: "es" }) });
      expect(mockRedirect).toHaveBeenCalledWith({
        href: expectedHref,
        locale: "es",
      });

      mockRedirect.mockClear();

      await PageComponent({ params: Promise.resolve({ locale: "en" }) });
      expect(mockRedirect).toHaveBeenCalledWith({
        href: expectedHref,
        locale: "en",
      });
    },
  );
});
