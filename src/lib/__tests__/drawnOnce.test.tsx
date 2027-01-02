import { createContext, use, useContext, useEffect, useState, type ReactNode } from "react";
import { act } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { EvolutinCard } from "@/app/[locale]/zcash-evolution/data/EvolutionCard";
import VisualizerPage from "@/app/[locale]/visualizer/page";
import LatestArticles from "@/components/Home/LatestArticles";
import type { NetworkUpgrade } from "@/app/[locale]/zcash-evolution/data/networkUpgrade";

// A page the server has drawn must stay as it is when the browser takes over.
// If the two disagree about one text, or something changes around a part whose
// code is still on its way, React throws the finished page away and starts again.
const { renderToString } = jest.requireActual("react-dom/server.node");

jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ locale: "yo", t: {} }) }));
jest.mock("@/lib/latestArticles", () => ({
  ...jest.requireActual("@/lib/latestArticles"),
  getLatestArticles: () => [
    { path: "a", title: "Àpilẹ̀kọ", href: "/a", section: "Zcash", excerpt: "", firstCommit: "2025-12-26", isNew: false },
  ],
}));

// Only the title and description of the lesson page; next-intl's routing can't be loaded here.
jest.mock("@/components/visualizer/visualizerMetadata", () => ({ buildVisualizerMetadata: () => ({}) }));

const Around = createContext("server");
let mockCode: Promise<void> | null = null;
jest.mock("@/components/visualizer/VisualizerHub", () => ({
  VisualizerHub: () => {
    if (mockCode) use(mockCode);
    return <p>All lessons, around: {useContext(Around)}</p>;
  },
}));

let box: HTMLDivElement;
let root: Root | null = null;
let problems: unknown[];
beforeEach(() => {
  box = document.body.appendChild(document.createElement("div"));
  problems = [];
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  box.remove();
  mockCode = null;
  jest.restoreAllMocks();
});
const takeOver = (page: ReactNode) =>
  act(async () => {
    root = hydrateRoot(box, page, { onRecoverableError: (error) => problems.push(error) });
  });

describe("the browser takes over the page the server has drawn", () => {
  it("keeps the home page when the browser doesn't know the language's month names", async () => {
    // Chrome has no dates in Yoruba, Igbo, Hausa and Ewe and writes them in its own language.
    const date = jest.spyOn(Date.prototype, "toLocaleDateString").mockReturnValue("26 Oṣù Ọ̀pẹ̀");
    box.innerHTML = renderToString(<LatestArticles />);
    const title = box.querySelector("h3");
    date.mockReturnValue("Dec 26");
    await takeOver(<LatestArticles />);

    expect(problems).toEqual([]);
    expect(box.querySelector("h3")).toBe(title);
    expect(box).toHaveTextContent("26 Oṣù Ọ̀pẹ̀");
  });

  it("keeps the Zcash evolution page in a browser that writes numbers differently", async () => {
    const upgrade = {
      name: "NU5", blockHeight: 1687104, date: "May 31, 2022", status: "past", eraColor: "0 0% 50%",
      features: [], zips: [], description: "",
    } as unknown as NetworkUpgrade;
    const write = Number.prototype.toLocaleString;
    let home = "en-US";
    jest.spyOn(Number.prototype, "toLocaleString").mockImplementation(function (this: number, locale, options) {
      return write.call(this, locale ?? home, options);
    });
    box.innerHTML = renderToString(<EvolutinCard upgrade={upgrade} index={0} />);
    home = "de-DE";
    await takeOver(<EvolutinCard upgrade={upgrade} index={0} />);

    expect(problems).toEqual([]);
    expect(box).toHaveTextContent("1,687,104");
  });

  it("keeps the lessons on the page while their code is still loading", async () => {
    function Site() {
      const [around, setAround] = useState("server");
      // Theme, language and reading path all settle like this right after the start.
      useEffect(() => setAround("browser"), []);
      return <Around value={around}><VisualizerPage /></Around>;
    }
    box.innerHTML = renderToString(<Site />);
    let arrive = () => {};
    mockCode = new Promise((done) => { arrive = done; });
    await takeOver(<Site />);
    expect(box.querySelector("p")).toBeVisible();

    await act(async () => { arrive(); await mockCode; });
    expect(box).toHaveTextContent("All lessons, around: browser");
    expect(problems).toEqual([]);
  });
});
