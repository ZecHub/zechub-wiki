import { fireEvent, render, screen } from "@testing-library/react";
import QuickStartClient from "@/app/[locale]/developers/quick-start/QuickStartClient";

jest.mock("next/font/google", () => ({
  Space_Mono: () => ({ variable: "font-space-mono" }),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}));

// Other sections of the page have apt commands of their own.
const ZEBRA_APT = "sudo apt install libclang-dev clang pkg-config openssl protobuf-compiler npm";

describe("QuickStartClient install steps", () => {
  it("gives macOS its own dependency commands, not apt", () => {
    render(<QuickStartClient />);

    fireEvent.click(screen.getByRole("button", { name: "Linux" }));
    expect(document.body).toHaveTextContent(ZEBRA_APT);

    fireEvent.click(screen.getByRole("button", { name: "macOS" }));
    expect(document.body).not.toHaveTextContent(ZEBRA_APT);
    expect(document.body).toHaveTextContent("xcode-select --install");
  });

  it("links to Zebra's own troubleshooting page", () => {
    render(<QuickStartClient />);

    expect(screen.getByRole("link", { name: /Troubleshooting Guide/ })).toHaveAttribute(
      "href",
      "https://zebra.zfnd.org/user/troubleshooting.html",
    );
  });
});
