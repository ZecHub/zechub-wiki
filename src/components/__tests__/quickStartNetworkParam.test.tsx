import { fireEvent, render, screen } from "@testing-library/react";
import QuickStartClient from "@/app/[locale]/developers/quick-start/QuickStartClient";

jest.mock("next/font/google", () => ({
  Space_Mono: () => ({ variable: "font-space-mono" }),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("QuickStartClient with shared ?network= param", () => {
  it("writes ?network=testnet on toggle and clears it on mainnet", () => {
    render(<QuickStartClient />);

    expect(screen.getByText(/network = "Mainnet"/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Testnet" }));
    expect(window.location.search).toBe("?network=testnet");
    expect(screen.getByText(/network = "Testnet"/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mainnet" }));
    expect(window.location.search).toBe("");
    expect(screen.getByText(/network = "Mainnet"/)).toBeInTheDocument();
  });

  it("initializes on testnet when ?network=testnet is in the URL", () => {
    window.history.replaceState(null, "", "/developers/quick-start?network=testnet");

    render(<QuickStartClient />);

    expect(screen.getByText(/network = "Testnet"/)).toBeInTheDocument();
  });
});
