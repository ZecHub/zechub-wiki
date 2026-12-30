import { render } from "@testing-library/react";
import Home from "../Home/Home";
import { PathProvider } from "../MyPath/PathProvider";
import en from "../../../dictionaries/en.json";

jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ locale: "en", t: { homeLanding: en.homeLanding } }) }));
jest.mock("@/hooks/useDarkModeContext", () => ({ useDarkModeContext: () => ({ dark: false }) }));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => <a href={href} {...props}>{children}</a>,
}));

test("card artwork is resized for the card instead of sending the 2400px file", () => {
  render(<PathProvider><Home /></PathProvider>);

  const art = [...document.querySelectorAll<HTMLImageElement>("img")].filter((img) => decodeURIComponent(img.src).includes("/explore/"));
  expect(art.length).toBeGreaterThan(20);
  for (const img of art) {
    expect(img.getAttribute("src")).toMatch(/^\/_next\/image\?/);
    expect(img.getAttribute("srcset")).toContain("w=384");
    expect(img).toHaveAttribute("loading", "lazy");
  }
});
