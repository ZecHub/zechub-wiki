import english from "../../../../dictionaries/en.json";
import { anchorOf, ANSWERS, choiceAt, CHOICES, TOOLS } from "../answers";

const { answers, choices, tools } = english.sapling;

describe("the answers", () => {
  it("each have a button and a text", () => {
    expect(Object.keys(choices).sort()).toEqual([...CHOICES].sort());
    expect(Object.keys(answers).sort()).toEqual([...CHOICES].sort());
  });

  it("can each be linked", () => {
    expect(CHOICES.map(anchorOf)).toContain("wallet-dat");
    for (const choice of CHOICES) expect(choiceAt(`#${anchorOf(choice)}`)).toBe(choice);
    expect(choiceAt("")).toBeUndefined();
    expect(choiceAt("#sources")).toBeUndefined();
  });

  it("name only tools and links that have a text", () => {
    for (const { tools: names = [], links = [] } of Object.values(ANSWERS))
      for (const name of [...names, ...links]) expect(tools).toHaveProperty(name);
  });

  it("send nobody to a page without https", () => {
    for (const { href } of Object.values(TOOLS)) expect(href).toMatch(/^https:\/\//);
  });

  it("say what a missed date means wherever something has to be done", () => {
    for (const choice of ["wallet", "words", "walletDat", "key", "multisig"] as const) {
      const { missed } = answers[choice] as { missed?: string };
      expect(Boolean(missed ?? ANSWERS[choice].missed)).toBe(true);
    }
  });

  it("know which of their lines are over once the date is", () => {
    for (const choice of CHOICES) {
      const { verdict, steps = [] } = answers[choice] as { verdict: string; steps?: string[] };
      const { dated = false, stepsInPause = steps.keys() } = ANSWERS[choice];
      expect([choice, dated]).toEqual([choice, verdict.includes("{date}")]);
      for (const k of stepsInPause) expect([choice, k, steps[k]]).toEqual([choice, k, expect.not.stringContaining("{date}")]);
    }
  });

  // Only whole wallets carry what the planned way back needs.
  it("don't tell somebody with a single key that the words will help", () => {
    expect(ANSWERS.key.missed).toBeUndefined();
    expect(answers.key.missed).toMatch(/^Don't count on/);
  });
});
