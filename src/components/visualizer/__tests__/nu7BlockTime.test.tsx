import { render, screen } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { useLanguage } from "@/context/LanguageContext";
import { Difficulty } from "../blockchain-foundation/Difficulty";
import { stages } from "../blockchain-foundation/types";
import * as MiningHalo from "../MiningHalo/MiningHaloContent";
import * as PrivacyUsecases from "../PrivacyUsecases/PrivacyUsecasesContent";
import en from "../../../../dictionaries/en.json";

jest.mock("@/context/LanguageContext", () => ({ useLanguage: jest.fn() }));

const mockDictionary = (t: unknown) => {
  jest.mocked(useLanguage).mockReturnValue({ t } as ReturnType<typeof useLanguage>);
};

// Since NU7 (block 3,543,405, ZIP 218) the mainnet target block spacing is
// 25 seconds. These visualizers describe today's chain, so they must not say 75.
describe("visualizers describe today's chain with 25-second blocks", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it.each(["equihash", "network-stats"])("Mining & Halo 2: %s block time", (type) => {
    const stage = MiningHalo.STAGES.find((s) => s.type === type)!;
    render(<MiningHalo.StageContent stage={stage} isAnimating={false} />);
    expect(screen.getByText("~25s")).toBeInTheDocument();
    expect(screen.queryByText("~75s")).not.toBeInTheDocument();
  });

  it("Privacy use cases: remittance comparison", () => {
    const stage = PrivacyUsecases.STAGES.find((s) => s.type === "remittances")!;
    render(<PrivacyUsecases.StageContent stage={stage} isAnimating={false} />);
    expect(screen.getByText("• ~25 seconds")).toBeInTheDocument();
    expect(screen.queryByText(/75 seconds/)).not.toBeInTheDocument();
  });

  it.each([
    ["English dictionary", en],
    ["built-in fallbacks", {}],
  ])("Blockchain Foundation difficulty step: %s", (_name, t) => {
    mockDictionary(t);
    render(<Difficulty />);
    expect(screen.getByText("25 seconds")).toBeInTheDocument();
    expect(screen.getByText("Target: 25 sec")).toBeInTheDocument();
    expect(screen.queryByText(/75/)).not.toBeInTheDocument();
  });

  it("Blockchain Foundation difficulty step description", () => {
    const step = stages.find((s) => s.blockchainType === "difficulty");
    expect(step?.description).toContain("Zcash targets 25-second blocks.");
  });

  it("every dictionary states 25 for the current block target", () => {
    const dir = join(process.cwd(), "dictionaries");
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) {
      const difficulty = JSON.parse(readFileSync(join(dir, file), "utf8"))?.pages?.visualizer
        ?.difficulty;
      if (!difficulty) continue;
      for (const key of ["zcashBlockTime", "target"]) {
        if (difficulty[key] === undefined) continue;
        expect(`${file} ${key}: ${difficulty[key]}`).toMatch(/: \D*25\D*$/);
      }
    }
  });
});
