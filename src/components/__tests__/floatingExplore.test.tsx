import { fireEvent, render, screen } from "@testing-library/react";
import FloatingExplore from "../FloatingExplore";
import { DarkModeContext } from "@/context/DarkModeContext";
import { exploreMenu } from "@/constants/explore-menu";

jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ t: {} }) }));
jest.mock("@/i18n/navigation", () => ({
  usePathname: () => "/zcash-tech/halo",
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => <a href={href} {...props}>{children}</a>,
}));

afterEach(() => document.head.replaceChildren());

const menu = (dark: boolean) => (
  <DarkModeContext.Provider value={{ dark, setDark: () => {} }}>
    <FloatingExplore />
  </DarkModeContext.Provider>
);

// Everything on the page that makes the browser fetch a picture. (jsdom does not reflect link.as, so match on rel.)
const imageRequests = () => [
  ...[...document.querySelectorAll('link[rel="preload"]')].map((link) => link.getAttribute("href") ?? ""),
  ...[...document.querySelectorAll("img")].map((img) => img.getAttribute("src") ?? ""),
];

test("a closed menu downloads no icons, in either theme", () => {
  const { rerender } = render(menu(true));
  expect(imageRequests()).toEqual([]);

  rerender(menu(false));
  expect(imageRequests()).toEqual([]);
});

test("opening the menu asks for icon-sized copies, never the original files", () => {
  render(menu(true));
  fireEvent.click(screen.getAllByRole("button", { name: "Explore" })[0]);

  const requests = imageRequests();
  expect(requests).toHaveLength(exploreMenu.mainLinks.length);
  for (const src of requests) {
    expect(src).toMatch(/^\/_next\/image\?url=%2Fexplore%2Fdark%2F[a-z-]+\.png&w=(32|48)&/);
  }
});
