import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WalletList from "@/components/Wallet/WalletList";
import { parseMarkdown } from "@/lib/parseMarkdown";

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="markdown">{children}</div>
  ),
}));
jest.mock("remark-gfm", () => ({ __esModule: true, default: () => {} }));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}));

const wallets = parseMarkdown(`
## [Alive](https://alive.example)
- Devices: Mobile
- Pools: Orchard | Ironwood
- NU7: Compatible
- Stage: Beta

---

## [Gone](https://gone.example)
- Devices: Desktop
- Pools: Orchard
- Status: Deprecated | End-of-life, no NU6.3 support
`);

// Filter categories start collapsed, so a test has to open one to reach its options.
const openCategory = async (
  user: ReturnType<typeof userEvent.setup>,
  category: string,
) => {
  const header = await within(
    document.querySelector(".wl-sidebar") as HTMLElement,
  ).findByRole("button", { name: category });
  if (header.getAttribute("aria-expanded") !== "true") await user.click(header);
};

beforeEach(() => {
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({}) })) as any;
});

afterEach(() => {
  window.history.replaceState({}, "", "/wallets");
  delete (navigator as any).clipboard;
});

describe("WalletList", () => {
  it("lists a deprecated wallet only in the bottom section, with its reason", async () => {
    render(<WalletList allWallets={wallets} />);

    expect(screen.getAllByText("1 wallet").length).toBeGreaterThan(0);
    const section = screen
      .getByText(/Deprecated \/ no longer supports Zcash \(1\)/)
      .closest("details") as HTMLElement;
    expect(section).toHaveAttribute("open");
    expect(within(section).getByText("Gone")).toBeInTheDocument();
    expect(within(section).getByText("End-of-life, no NU6.3 support")).toBeInTheDocument();
    expect(within(section).queryByText("Alive")).not.toBeInTheDocument();
    expect(within(section).queryByText(/^NU7: /)).not.toBeInTheDocument();
  });

  it("applies the filters to the deprecated section too, hiding it when nothing matches", async () => {
    const user = userEvent.setup();
    render(<WalletList allWallets={wallets} />);
    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    const deprecatedHeading = /Deprecated \/ no longer supports Zcash/;

    await openCategory(user, "Pools");
    await openCategory(user, "Devices");

    // Both wallets have Orchard: the deprecated one stays listed.
    const orchard = await within(sidebar).findByRole("checkbox", { name: "Orchard" });
    await user.click(orchard);
    expect(screen.getByText(/Deprecated \/ no longer supports Zcash \(1\)/)).toBeInTheDocument();

    // Only the active wallet is Mobile: the section disappears.
    await user.click(within(sidebar).getByRole("checkbox", { name: "Mobile" }));
    expect(screen.queryByText(deprecatedHeading)).not.toBeInTheDocument();
    expect(screen.queryByText("Gone")).not.toBeInTheDocument();

    // Clearing the filters brings it back.
    await user.click(within(sidebar).getByRole("checkbox", { name: "Mobile" }));
    await user.click(orchard);
    expect(screen.getByText(/Deprecated \/ no longer supports Zcash \(1\)/)).toBeInTheDocument();
  });

  it("builds the filters from active wallets only", async () => {
    const user = userEvent.setup();
    render(<WalletList allWallets={wallets} />);

    // "Mobile" comes from the active wallet; "Desktop" only from the deprecated one.
    await openCategory(user, "Devices");
    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    expect(within(sidebar).getByText("Mobile")).toBeInTheDocument();
    expect(within(sidebar).queryByText("Desktop")).not.toBeInTheDocument();
  });

  it("shows the NU7 badge and the release stage on an active wallet", () => {
    render(<WalletList allWallets={wallets} />);

    expect(screen.getByText("NU7: Compatible")).toBeInTheDocument();
    expect(screen.getAllByText("Beta").length).toBeGreaterThan(0);
  });

  it("groups only beta wallets separately and leaves Nym Mixnet as a filter", () => {
    const list = parseMarkdown(`
## [Regular](https://regular.example)
- Devices: Mobile
- Pools: Ironwood
- NU7: Compatible

---
## [Preview](https://preview.example)
- Devices: Mobile
- Pools: Ironwood
- NU7: Compatible
- Stage: Beta

---
## [Clear](https://clear.example)
- Devices: Mobile
- Pools: Transparent
- NU7: Compatible

---
## [Private](https://private.example)
- Devices: Mobile
- Pools: Ironwood
- NU7: Compatible
- Nym Mixnet: Supported
`);

    render(<WalletList allWallets={list} />);

    const beta = screen
      .getByText("Beta wallets (1)")
      .closest("section") as HTMLElement;

    expect(within(beta).getByText("Preview")).toBeInTheDocument();
    expect(within(beta).queryByText("Regular")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Transparent-only wallets/)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Nym Mixnet support/)
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Clear" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Private" })
    ).toBeInTheDocument();
  });

  it("filters by Nym Mixnet support", async () => {
    const user = userEvent.setup();
    const list = parseMarkdown(`
## [Regular](https://regular.example)
- Devices: Mobile
- Pools: Ironwood

---
## [Private](https://private.example)
- Devices: Mobile
- Pools: Ironwood
- Nym Mixnet: Supported
`);

    render(<WalletList allWallets={list} />);

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    await openCategory(user, "Nym Mixnet");
    const supported = await within(sidebar).findByRole("checkbox", {
      name: "Supported",
    });

    await user.click(supported);

    expect(
      screen.queryByRole("heading", { name: "Regular" })
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { name: "Private" }).length
    ).toBeGreaterThan(0);
  });

  it("labels open and closed source wallets and filters by source", async () => {
    const user = userEvent.setup();
    const list = parseMarkdown(`
## [Open](https://open.example)
- Devices: Mobile
- Pools: Ironwood
- Source Code: https://github.com/example/open
- Source: Open Source

---
## [Closed](https://closed.example)
- Devices: Mobile
- Pools: Ironwood
- Source Code: https://github.com/example/closed
- Source: Closed Source
`);

    render(<WalletList allWallets={list} />);

    const openCard = screen
      .getByRole("heading", { name: "Open" })
      .closest(".wallet-item") as HTMLElement;
    const closedCard = screen
      .getByRole("heading", { name: "Closed" })
      .closest(".wallet-item") as HTMLElement;

    expect(
      within(openCard).getByText("Open Source")
    ).toHaveAttribute(
      "href",
      "https://github.com/example/open"
    );
    expect(within(closedCard).getByText("Closed Source")).toBeInTheDocument();

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    await openCategory(user, "Source");
    const openSource = await within(sidebar).findByRole("checkbox", {
      name: "Open Source",
    });

    await user.click(openSource);

    expect(
      screen.getByRole("heading", { name: "Open" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Closed" })
    ).not.toBeInTheDocument();
  });

  it("shows explicitly open-source wallets without a repository URL in the source filter", async () => {
    const user = userEvent.setup();
    const list = parseMarkdown(`
## [OpenWithoutUrl](https://open.example)
- Devices: Mobile
- Pools: Ironwood
- Source: Open Source

---
## [Closed](https://closed.example)
- Devices: Mobile
- Pools: Ironwood
- Source: Closed Source
`);

    render(<WalletList allWallets={list} />);

    const openCard = screen
      .getByRole("heading", { name: "OpenWithoutUrl" })
      .closest(".wallet-item") as HTMLElement;
    expect(within(openCard).getByText("Open Source")).toBeInTheDocument();

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    await openCategory(user, "Source");
    await user.click(
      await within(sidebar).findByRole("checkbox", { name: "Open Source" })
    );

    expect(
      screen.getByRole("heading", { name: "OpenWithoutUrl" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Closed" })
    ).not.toBeInTheDocument();
  });

  it("sorts by rating first, NU8 compatibility second, and ignores NU7", async () => {
    const list = parseMarkdown(`
## [NoStatus](https://a.example)
- Devices: Mobile

---

## [Legacy](https://b.example)
- Devices: Mobile
- NU7: Compatible

---

## [Transparent](https://c.example)
- Devices: Mobile
- NU8: Compatible for Transparent ZEC

---

## [BetaReady](https://d.example)
- Devices: Mobile
- NU8: Ready

---

## [AlphaReady](https://e.example)
- Devices: Mobile
- NU8: Compatible

---

## [HighRating](https://f.example)
- Devices: Mobile
- NU8: Not Ready

---

## [NegativeRating](https://g.example)
- Devices: Mobile
- NU8: Compatible
`);
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        HighRating: 50,
        Legacy: 10,
        Transparent: 10,
        BetaReady: 10,
        AlphaReady: 10,
        NegativeRating: -1,
      }),
    })) as any;
    render(<WalletList allWallets={list} />);

    await waitFor(() => {
      const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
      expect(titles).toEqual([
        "HighRating",
        "AlphaReady",
        "BetaReady",
        "Transparent",
        "Legacy",
        "NoStatus",
        "NegativeRating",
      ]);
    });
  });

  it("filters by network upgrade version, not compatibility status", async () => {
    const user = userEvent.setup();
    const list = parseMarkdown(`
## [Compatible](https://a.example)
- Devices: Mobile
- Pools: Ironwood
- NU7: Compatible
- NU8: Compatible

---

## [NotReady](https://b.example)
- Devices: Mobile
- Pools: Ironwood
- NU7: Not Ready

---

## [Transparent](https://c.example)
- Devices: Mobile
- Pools: Transparent
- NU7: Compatible for Transparent ZEC
`);
    render(<WalletList allWallets={list} />);

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    await openCategory(user, "Network Upgrades");
    const nu7 = await within(sidebar).findByRole("checkbox", { name: "NU7" });
    const nu8 = within(sidebar).getByRole("checkbox", { name: "NU8" });

    expect(
      within(sidebar).queryByRole("checkbox", { name: "Compatible" }),
    ).not.toBeInTheDocument();

    await user.click(nu7);

    expect(screen.getByRole("heading", { name: "Compatible" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Transparent" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "NotReady" })).not.toBeInTheDocument();

    await user.click(nu7);
    await user.click(nu8);

    expect(screen.getByRole("heading", { name: "Compatible" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Transparent" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "NotReady" })).not.toBeInTheDocument();
  });

  it("loads filters from the URL and keeps the URL in sync", async () => {
    window.history.replaceState({}, "", "/wallets?feature=Voting");

    const list = parseMarkdown(`
## [Voter](https://voter.example)
- Devices: Mobile
- Pools: Ironwood
- Features: Voting
- NU7: Compatible

---

## [Other](https://other.example)
- Devices: Mobile
- Pools: Ironwood
- Features: Swaps
- NU7: Compatible
`);
    const user = userEvent.setup();
    render(<WalletList allWallets={list} />);

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Voter" })).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: "Other" })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(window.location.search).toContain("filter=features:voting"),
    );

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    const voting = await within(sidebar).findByRole("checkbox", { name: "Voting" });
    expect(voting).toBeChecked();

    await user.click(voting);

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Other" })).toBeInTheDocument(),
    );
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("canonicalizes alias values in the filter list and wallet tags", async () => {
    const user = userEvent.setup();
    const list = parseMarkdown(`
## [Alias wallet](https://alias.example)
- Devices: Mobile
- Pools: Ironwood
- Features: Pool Transfers
- Wallet Support: Self-Custody | Watch-only Monitoring
- NU7: Compatible
`);
    render(<WalletList allWallets={list} />);

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    await openCategory(user, "Features");
    await openCategory(user, "Wallet Support");
    const poolTransfer = await within(sidebar).findByRole("checkbox", {
      name: "Pool Transfer",
    });

    expect(
      within(sidebar).getByRole("checkbox", { name: "Self-Custodial" }),
    ).toBeInTheDocument();
    expect(
      within(sidebar).getByRole("checkbox", { name: "Watch-only" }),
    ).toBeInTheDocument();
    expect(
      within(sidebar).queryByRole("checkbox", { name: "Pool Transfers" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Pool Transfer").length).toBeGreaterThan(0);

    await user.click(poolTransfer);

    expect(
      screen.getByRole("heading", { name: "Alias wallet" }),
    ).toBeInTheDocument();
  });

  it("drops values that belong to a different category", async () => {
    const user = userEvent.setup();
    const list = parseMarkdown(`
## [Misfiled wallet](https://misfiled.example)
- Devices: Mobile
- Pools: Ironwood
- Features: Self-Custodial | Biometric Authentication
- NU7: Compatible
`);
    render(<WalletList allWallets={list} />);

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    await openCategory(user, "Features");
    expect(
      await within(sidebar).findByRole("checkbox", {
        name: "Biometric Authentication",
      }),
    ).toBeInTheDocument();
    expect(
      within(sidebar).queryByRole("checkbox", { name: "Self-Custodial" }),
    ).not.toBeInTheDocument();
    // Nothing valid is left for Wallet Support, so the category itself is not listed.
    expect(
      within(sidebar).queryByRole("button", { name: "Wallet Support" }),
    ).not.toBeInTheDocument();
  });

  it("resolves alias filter URLs to the canonical filter", async () => {
    window.history.replaceState(
      {},
      "",
      "/wallets?filter=features:poolTransfers",
    );
    const list = parseMarkdown(`
## [Alias wallet](https://alias.example)
- Devices: Mobile
- Pools: Ironwood
- Features: Pool Transfers
- NU7: Compatible
`);
    render(<WalletList allWallets={list} />);

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    const poolTransfer = await within(sidebar).findByRole("checkbox", {
      name: "Pool Transfer",
    });

    await waitFor(() => expect(poolTransfer).toBeChecked());
    expect(
      screen.getByRole("heading", { name: "Alias wallet" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(window.location.search).toContain(
        "filter=features:poolTransfer",
      ),
    );
  });

  it("copies the canonical filter URL from the sidebar header", async () => {
    window.history.replaceState({}, "", "/wallets?feature=Voting");
    const user = userEvent.setup();
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const list = parseMarkdown(`
## [Voter](https://voter.example)
- Devices: Mobile
- Pools: Ironwood
- Features: Voting
- NU7: Compatible
`);
    render(<WalletList allWallets={list} />);

    const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
    const voting = await within(sidebar).findByRole("checkbox", { name: "Voting" });
    await waitFor(() => expect(voting).toBeChecked());

    await user.click(
      within(sidebar).getByRole("button", { name: "Copy filter URL" }),
    );

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        "http://localhost/wallets?filter=features:voting",
      ),
    );
  });
});
