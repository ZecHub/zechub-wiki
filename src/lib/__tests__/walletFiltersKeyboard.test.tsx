
import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WalletList from "@/components/Wallet/WalletList";

jest.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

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

jest.mock("@/components/Wallet/WalletItem", () => ({
  __esModule: true,
  default: ({ title }: { title: string }) => <h2>{title}</h2>,
}));

const wallets = [
  {
    title: "Pocket wallet",
    devices: ["Mobile"],
    operatingSystem: ["Android"],
  },
  {
    title: "Desk wallet",
    devices: ["Desktop"],
    operatingSystem: ["Linux"],
  },
].map((wallet) => ({
  ...wallet,
  url: "https://example.com",
  imageUrl: "/wallet.png",
  pools: ["Orchard"],
  features: ["Shielded Transactions"],
  walletSupport: ["Unified Address"],
  syncSpeed: "",
  nu7: "Compatible",
}));

function renderMobile() {
  // Model the existing narrow-screen sidebar visibility.
  // This is not a layout test.
  return render(
    <>
      <style>{".wl-sidebar { display: none; }"}</style>
      <WalletList allWallets={wallets} />
      <button>After wallets</button>
    </>
  );
}

async function expandCategory(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
  name: string,
) {
  const header = within(container).getByRole("button", {
    name: new RegExp(`^${name}`),
  });
  if (header.getAttribute("aria-expanded") !== "true") {
    await user.click(header);
  }
}

describe("Wallet filtering keyboard access", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    window.history.replaceState({}, "", "/wallets");
  });

  it.each(["{Enter}", " "])(
    "opens with %s, focuses the panel and returns to the opener after Escape",
    async (key) => {
      const user = userEvent.setup();

      renderMobile();

      await user.tab();

      const opener = screen.getByRole("button", {
        name: /^Filters/,
      });

      expect(opener).toHaveFocus();

      await user.keyboard(key);

      const dialog = await screen.findByRole("dialog", {
        name: "Filters",
      });

      await waitFor(() =>
        expect(
          within(dialog).getByRole("button", {
            name: "Close",
          })
        ).toHaveFocus()
      );

      await user.keyboard("{Escape}");

      await waitFor(() =>
        expect(
          screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
      );

      await waitFor(() => expect(opener).toHaveFocus());
    }
  );

  it(
    "contains Tab navigation and selects a filter with Space without moving focus",
    async () => {
      const user = userEvent.setup();

      renderMobile();

      await user.click(
        screen.getByRole("button", { name: /^Filters/ })
      );

      const dialog = await screen.findByRole("dialog", {
        name: "Filters",
      });

      const close = within(dialog).getByRole("button", {
        name: "Close",
      });

      await waitFor(() => expect(close).toHaveFocus());

      await expandCategory(user, dialog, "Devices");
      await expandCategory(user, dialog, "Pools");
      await expandCategory(user, dialog, "Features");
      await expandCategory(user, dialog, "Network Upgrades");

      close.focus();

      await user.tab({ shift: true });

      expect(
        within(dialog).getByRole("button", {
          name: "Copy filter URL",
        })
      ).toHaveFocus();

      await user.tab({ shift: true });

      // Network upgrades are the final filter group.
      const nu8Info = within(dialog).getByRole("button", {
        name: "About NU8",
      });

      expect(nu8Info).toHaveFocus();

      await user.tab({ shift: true });

      expect(
        within(dialog).getByRole("checkbox", {
          name: "NU8",
        })
      ).toHaveFocus();

      await user.tab();

      expect(nu8Info).toHaveFocus();

      await user.tab();

      expect(
        within(dialog).getByRole("button", {
          name: "Copy filter URL",
        })
      ).toHaveFocus();

      await user.tab();

      expect(close).toHaveFocus();

      await user.tab();

      expect(
        within(dialog).getByRole("button", {
          name: /^Show \d+ wallets?$/,
        })
      ).toHaveFocus();

      await user.tab();

      // Category header comes before its info button and options.
      expect(
        within(dialog).getByRole("button", {
          name: "Devices",
        })
      ).toHaveFocus();

      await user.tab();

      expect(
        within(dialog).getByRole("button", {
          name: "About the Devices filter",
        })
      ).toHaveFocus();

      await user.tab();

      const mobile = within(dialog).getByRole(
        "checkbox",
        { name: "Mobile" }
      );

      expect(mobile).toHaveFocus();

      await user.keyboard(" ");

      expect(mobile).toBeChecked();
      expect(mobile).toHaveFocus();

      await user.keyboard("{Escape}");

      await waitFor(() =>
        expect(
          screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
      );

      expect(
        screen.getAllByText("1 wallet").length
      ).toBeGreaterThan(0);

      expect(
        screen.getByRole("heading", {
          name: "Pocket wallet",
        })
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("heading", {
          name: "Desk wallet",
        })
      ).not.toBeInTheDocument();
    }
  );

  it(
    "opens filter information above the mobile filter drawer and closes only the info dialog",
    async () => {
      const user = userEvent.setup();

      renderMobile();

      await user.click(
        screen.getByRole("button", { name: /^Filters/ })
      );

      const drawer = await screen.findByRole("dialog", {
        name: "Filters",
      });

      const info = within(drawer).getByRole("button", {
        name: "About the Devices filter",
      });

      await user.click(info);

      const infoDialog = await screen.findByRole("dialog", {
        name: "About the Devices filter",
      });

      expect(
        within(infoDialog).getByText(/kind of device/)
      ).toBeInTheDocument();

      await user.keyboard("{Escape}");

      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", {
            name: "About the Devices filter",
          })
        ).not.toBeInTheDocument()
      );

      expect(
        screen.getByRole("dialog", { name: "Filters" })
      ).toBeInTheDocument();
      await waitFor(() => expect(info).toHaveFocus());
    }
  );

  it.each(["{Enter}", " "])(
    "removes the final chip with %s and restores the opener",
    async (key) => {
      const user = userEvent.setup();

      renderMobile();

      const opener = screen.getByRole("button", {
        name: /^Filters/,
      });

      await user.click(opener);

      const drawer = document.querySelector(
        ".wl-mobile-drawer"
      ) as HTMLElement;

      await expandCategory(user, drawer, "Devices");

      await user.click(
        within(drawer).getByRole("checkbox", {
          name: "Mobile",
        })
      );

      await user.click(
        within(drawer).getByRole("button", {
          name: "Close",
        })
      );

      await waitFor(() =>
        expect(
          document.querySelector(".wl-mobile-drawer")
        ).toBeNull()
      );

      opener.focus();

      await user.tab();

      const chip = screen.getByRole("button", {
        name: "Mobile Close",
      });

      expect(chip).toHaveFocus();

      await user.keyboard(key);

      expect(
        screen.queryByRole("button", {
          name: "Mobile Close",
        })
      ).not.toBeInTheDocument();

      expect(
        screen.getAllByText("2 wallets").length
      ).toBeGreaterThan(0);

      expect(opener).toHaveFocus();
    }
  );

  it(
    "moves focus to the next chip, then the previous chip when removing selected filters",
    async () => {
      const user = userEvent.setup();

      renderMobile();

      await user.click(
        screen.getByRole("button", { name: /^Filters/ })
      );

      const drawer = document.querySelector(
        ".wl-mobile-drawer"
      ) as HTMLElement;

      await expandCategory(user, drawer, "Devices");
      await expandCategory(user, drawer, "Pools");
      await expandCategory(user, drawer, "Features");

      for (const name of [
        "Mobile",
        "Orchard",
        "Shielded Transactions",
      ]) {
        await user.click(
          within(drawer).getByRole("checkbox", {
            name,
          })
        );
      }

      await user.click(
        within(drawer).getByRole("button", {
          name: "Close",
        })
      );

      await waitFor(() =>
        expect(
          document.querySelector(".wl-mobile-drawer")
        ).toBeNull()
      );

      await user.click(
        screen.getByRole("button", {
          name: "Mobile Close",
        })
      );

      expect(
        screen.getByRole("button", {
          name: "Orchard Close",
        })
      ).toHaveFocus();

      await user.click(
        screen.getByRole("button", {
          name: "Shielded Transactions Close",
        })
      );

      expect(
        screen.getByRole("button", {
          name: "Orchard Close",
        })
      ).toHaveFocus();
    }
  );

  it(
    "preserves pointer selection across Close and backdrop dismissal without refetching ratings",
    async () => {
      const user = userEvent.setup();

      renderMobile();

      const opener = screen.getByRole("button", {
        name: /^Filters/,
      });

      await user.click(opener);

      let dialog = await screen.findByRole("dialog", {
        name: "Filters",
      });

      await expandCategory(user, dialog, "Devices");

      await user.click(
        within(dialog).getByRole("checkbox", {
          name: "Mobile",
        })
      );

      expect(
        within(dialog).getByRole("checkbox", {
          name: "Mobile",
        })
      ).toBeChecked();

      await user.click(
        within(dialog).getByRole("button", {
          name: "Close",
        })
      );

      await waitFor(() => expect(opener).toHaveFocus());

      expect(
        screen.getAllByText("1 wallet").length
      ).toBeGreaterThan(0);

      await user.click(opener);

      dialog = await screen.findByRole("dialog", {
        name: "Filters",
      });

      await expandCategory(user, dialog, "Devices");

      expect(
        within(dialog).getByRole("checkbox", {
          name: "Mobile",
        })
      ).toBeChecked();

      await user.click(dialog);

      await waitFor(() =>
        expect(
          screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
      );

      await waitFor(() => expect(opener).toHaveFocus());

      expect(global.fetch).toHaveBeenCalledTimes(1);
    }
  );

  it(
    "applies filters from the Show N wallets button and resets them with Clear all",
    async () => {
      const user = userEvent.setup();

      renderMobile();

      const opener = screen.getByRole("button", {
        name: /^Filters/,
      });

      await user.click(opener);

      let dialog = await screen.findByRole("dialog", {
        name: "Filters",
      });

      expect(
        within(dialog).getByRole("button", {
          name: "Show 2 wallets",
        })
      ).toBeInTheDocument();

      expect(
        within(dialog).queryByRole("button", {
          name: "Clear all",
        })
      ).not.toBeInTheDocument();

      await expandCategory(user, dialog, "Devices");

      await user.click(
        within(dialog).getByRole("checkbox", {
          name: "Mobile",
        })
      );

      await user.click(
        within(dialog).getByRole("button", {
          name: "Show 1 wallet",
        })
      );

      await waitFor(() =>
        expect(
          screen.queryByRole("dialog")
        ).not.toBeInTheDocument()
      );

      await waitFor(() => expect(opener).toHaveFocus());

      expect(
        screen.getByRole("heading", {
          name: "Pocket wallet",
        })
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("heading", {
          name: "Desk wallet",
        })
      ).not.toBeInTheDocument();

      expect(opener).toHaveAccessibleName(
        /^Filters\s*,\s*1 active$/
      );

      expect(opener).not.toHaveTextContent(
        /Settings|Navigation/
      );

      await user.click(opener);

      dialog = await screen.findByRole("dialog", {
        name: "Filters",
      });

      await expandCategory(user, dialog, "Devices");

      await user.click(
        within(dialog).getByRole("button", {
          name: "Clear all",
        })
      );

      await expandCategory(user, dialog, "Devices");

      expect(
        within(dialog).getByRole("checkbox", {
          name: "Mobile",
        })
      ).not.toBeChecked();

      expect(
        within(dialog).getByRole("button", {
          name: "Show 2 wallets",
        })
      ).toBeInTheDocument();
    }
  );

  it(
    "keeps the desktop checkbox filtering and result reset working",
    async () => {
      const user = userEvent.setup();

      render(<WalletList allWallets={wallets} />);

      const sidebar = document.querySelector(".wl-sidebar") as HTMLElement;
      await expandCategory(user, sidebar, "Devices");

      const mobile = await screen.findByRole(
        "checkbox",
        { name: "Mobile" }
      );

      await user.click(mobile);

      expect(
        screen.getAllByText("1 wallet").length
      ).toBeGreaterThan(0);

      expect(
        screen.getByRole("heading", {
          name: "Pocket wallet",
        })
      ).toBeInTheDocument();

      await user.click(mobile);

      expect(
        screen.getAllByText("2 wallets").length
      ).toBeGreaterThan(0);

      expect(
        screen.queryByRole("dialog")
      ).not.toBeInTheDocument();
    }
  );
});
