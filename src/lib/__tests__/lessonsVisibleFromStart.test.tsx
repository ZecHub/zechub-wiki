import { VisualizerHub } from "@/components/visualizer/VisualizerHub";
import english from "../../../dictionaries/en.json";

const { renderToString } = jest.requireActual("react-dom/server.node");

jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ locale: "en", t: jest.requireActual("../../../dictionaries/en.json") }) }));
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/visualizer",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
// next-intl can't be loaded here; the overview has no links of its own.
jest.mock("next-intl", () => ({ useLocale: () => "en" }));
jest.mock("@/i18n/navigation", () => ({ Link: () => null, useRouter: () => ({}), usePathname: () => "/visualizer" }));

it("shows the title and all lessons before the code of the page is there", () => {
  const page = document.createElement("div");
  page.innerHTML = renderToString(<VisualizerHub />);
  const invisible = [...page.querySelectorAll<HTMLElement>("[style]")].filter((e) => e.style.opacity !== "" && Number(e.style.opacity) < 0.1);

  expect(page).toHaveTextContent(english.visualizer.title);
  expect(page.querySelectorAll("h3").length).toBeGreaterThan(20);
  expect(invisible.map((e) => e.textContent?.slice(0, 40))).toEqual([]);
});
