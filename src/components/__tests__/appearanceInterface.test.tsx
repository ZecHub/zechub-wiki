import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "next-themes";
import ColorThemePicker, { COLOR_THEME_KEY } from "@/components/ColorThemePicker";
import { INTERFACE_KEY, applyInterface } from "@/lib/interfaces";

describe("Appearance menu: Interface section", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-interface");
  });

  it("shows Interface above Mode and Color theme", async () => {
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });
    const text = dialog.textContent ?? "";
    expect(text.indexOf("Interface")).toBeGreaterThanOrEqual(0);
    expect(text.indexOf("Interface")).toBeLessThan(text.indexOf("Mode"));
    expect(text.indexOf("Mode")).toBeLessThan(text.indexOf("Color theme"));
  });

  it("applies and saves Reader, then goes back to Classic", async () => {
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });

    const reader = within(dialog).getByRole("button", { name: /^Reader/ });
    const classic = within(dialog).getByRole("button", { name: /^Classic/ });
    expect(classic).toHaveAttribute("aria-pressed", "true");

    await user.click(reader);
    expect(document.documentElement.getAttribute("data-interface")).toBe("reader");
    expect(localStorage.getItem(INTERFACE_KEY)).toBe("reader");
    expect(reader).toHaveAttribute("aria-pressed", "true");
    expect(classic).toHaveAttribute("aria-pressed", "false");

    await user.click(classic);
    expect(document.documentElement.hasAttribute("data-interface")).toBe(false);
    expect(localStorage.getItem(INTERFACE_KEY)).toBe("classic");
  });

  it("applies and saves Desktop", async () => {
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });

    const desktop = within(dialog).getByRole("button", { name: /^Desktop/ });
    await user.click(desktop);

    expect(document.documentElement.getAttribute("data-interface")).toBe("desktop");
    expect(localStorage.getItem(INTERFACE_KEY)).toBe("desktop");
    expect(desktop).toHaveAttribute("aria-pressed", "true");
  });

  it("applies and saves Text", async () => {
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });

    const text = within(dialog).getByRole("button", { name: /^Text/ });
    await user.click(text);

    expect(document.documentElement.getAttribute("data-interface")).toBe("text");
    expect(localStorage.getItem(INTERFACE_KEY)).toBe("text");
    expect(text).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the colour theme when the interface changes", async () => {
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });
    await user.click(within(dialog).getByRole("button", { name: /^Sunset/ }));
    await user.click(within(dialog).getByRole("button", { name: /^Reader/ }));
    expect(document.documentElement.getAttribute("data-color-theme")).toBe("sunset");
    expect(document.documentElement.getAttribute("data-interface")).toBe("reader");
  });

  it("also offers interfaces in the compact menu without the mode switch", async () => {
    render(<ColorThemePicker />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });
    expect(within(dialog).getByRole("button", { name: /^Reader/ })).toBeInTheDocument();
    expect(dialog.textContent).not.toContain("Mode");
  });

  it("restores a saved interface as the selected option", async () => {
    localStorage.setItem(INTERFACE_KEY, "reader");
    applyInterface("reader");
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });
    expect(within(dialog).getByRole("button", { name: /^Reader/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("reflects an interface change made outside the picker", async () => {
    applyInterface("desktop");
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const dialog = screen.getByRole("dialog", { name: "Appearance" });
    const classic = within(dialog).getByRole("button", { name: /^Classic/ });
    const desktop = within(dialog).getByRole("button", { name: /^Desktop/ });
    expect(desktop).toHaveAttribute("aria-pressed", "true");

    act(() => applyInterface("classic"));

    await waitFor(() => {
      expect(classic).toHaveAttribute("aria-pressed", "true");
      expect(desktop).toHaveAttribute("aria-pressed", "false");
    });
  });
});

describe("Appearance menu: saved choices", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    localStorage.clear();
    // next-themes reads the system preference; jsdom has no matchMedia.
    window.matchMedia = jest.fn().mockImplementation(() => ({
      matches: false,
      addListener: () => {},
      removeListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });

  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("shows the saved colour theme as selected", async () => {
    localStorage.setItem(COLOR_THEME_KEY, "ocean");
    render(<ColorThemePicker withMode />);
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    expect(screen.getByRole("button", { name: /^Ocean/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Default/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows the active mode as selected and follows a change", async () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="dark">
        <ColorThemePicker withMode />
      </ThemeProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Appearance" }));
    const light = screen.getByRole("button", { name: "Light" });
    const dark = screen.getByRole("button", { name: "Dark" });
    expect(dark).toHaveAttribute("aria-pressed", "true");
    expect(light).toHaveAttribute("aria-pressed", "false");

    await user.click(light);
    expect(light).toHaveAttribute("aria-pressed", "true");
    expect(dark).toHaveAttribute("aria-pressed", "false");
  });
});
