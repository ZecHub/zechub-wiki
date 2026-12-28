import { TextEncoder } from "node:util";
import type { ComponentProps } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import english from "../../../../dictionaries/en.json";
import type { Shown } from "@/lib/saplingPause/status";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));
jest.mock("@/i18n/navigation", () => ({ Link: (props: ComponentProps<"a">) => <a {...props} /> }));

const copy = english.sapling;
const { choices, answers, found, status } = copy;
const button = (label: string) => screen.getByRole("button", { name: new RegExp(`^${label.replace(/[.()]/g, "\\$&")}`) });
const answer = (label: string) => document.getElementById(button(label).getAttribute("aria-controls")!)!;
const field = () => screen.getByLabelText(answers.address.field);

let SaplingCheck: typeof import("../SaplingCheck").default;
const show = (stage: Shown = "proposed", ahead = stage === "proposed" || stage === "decided") =>
  render(<SaplingCheck copy={copy} stage={stage} ahead={ahead} />);

beforeAll(async () => {
  // Every browser has it, jsdom doesn't.
  globalThis.TextEncoder ??= TextEncoder as typeof globalThis.TextEncoder;
  ({ default: SaplingCheck } = await import("../SaplingCheck"));
});

beforeEach(() => {
  window.history.replaceState(null, "", "/sapling");
  window.scrollBy = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

describe("what somebody has", () => {
  it("starts closed and opens one answer at a time", async () => {
    show();
    for (const { label } of Object.values(choices)) expect(answer(label)).not.toBeVisible();

    await userEvent.click(button(choices.walletDat.label));
    expect(button(choices.walletDat.label)).toHaveAttribute("aria-expanded", "true");
    expect(within(answer(choices.walletDat.label)).getByText(answers.walletDat.verdict)).toBeVisible();

    await userEvent.click(button(choices.key.label));
    expect(answer(choices.walletDat.label)).not.toBeVisible();
    expect(answer(choices.key.label)).toBeVisible();

    await userEvent.click(button(choices.key.label));
    expect(answer(choices.key.label)).not.toBeVisible();
  });

  it("puts the open answer into the address, so that it can be sent to somebody", async () => {
    show();
    await userEvent.click(button(choices.walletDat.label));
    expect(window.location.hash).toBe("#wallet-dat");
    await userEvent.click(button(choices.walletDat.label));
    expect(window.location.hash).toBe("");
  });

  it("opens the answer that a link names", () => {
    window.history.replaceState(null, "", "/sapling#multisig");
    show();
    expect(answer(choices.multisig.label)).toBeVisible();
  });

  it("tells each of them what a missed date means", async () => {
    show();
    await userEvent.click(button(choices.key.label));
    expect(within(answer(choices.key.label)).getByText(answers.key.missed)).toBeVisible();
    await userEvent.click(button(choices.words.label));
    expect(within(answer(choices.words.label)).getByText(copy.missed.words)).toBeVisible();
  });

  it("links every wallet to its own page", async () => {
    show();
    await userEvent.click(button(choices.words.label));
    const names = within(answer(choices.words.label)).getAllByRole("link", { name: /Official page/ });
    expect(names.map((link) => link.getAttribute("href"))).toEqual([
      "https://zodl.com/", "https://hhanh00.github.io/zkool2/", "https://argos.sovright.com/",
    ]);
  });

  it.each(["wallet", "words"] as const)("leads somebody with %s to the guide for moving ZEC out", async (choice) => {
    const { getByRole } = await opened(choice);
    expect(getByRole("link", { name: copy.tools.moving })).toHaveAttribute("href", "/using-zcash/moving-out-of-sapling");
  });
});

it.each([
  ["proposed", true], ["decided", true], ["outdated", true], ["paused", false], ["reopened", false], ["dropped", false], ["outdated", false],
] as const)("no answer says the same thing twice: %s, date still to come: %s", (stage, ahead) => {
  show(stage, ahead);
  for (const { label } of Object.values(choices)) {
    const lines = [...answer(label).querySelectorAll("p, li > span:last-child")].map((line) => line.textContent);
    expect(lines).toEqual([...new Set(lines)]);
  }
});

async function opened(choice: keyof typeof choices, ...state: Parameters<typeof show>) {
  show(...state);
  await userEvent.click(button(choices[choice].label));
  return within(answer(choices[choice].label));
}

describe("while Sapling is paused", () => {
  it("doesn't frighten people who probably aren't affected", async () => {
    const { getByText } = await opened("hardware", "paused");
    for (const line of [answers.hardware.verdict, answers.hardware.why, ...answers.hardware.steps]) expect(getByText(line)).toBeVisible();
  });

  it.each([
    ["wallet", [0, 1, 3]],
    ["words", [0, 1, 2, 3]],
  ] as const)("still tells somebody with %s how to look, but not to send anything", async (choice, kept) => {
    const { getByText, queryByText } = await opened(choice, "paused");
    expect(getByText(answers[choice].verdict)).toBeVisible();
    answers[choice].steps.forEach((step, k) => {
      if ((kept as readonly number[]).includes(k)) expect(getByText(step)).toBeVisible();
      else expect(queryByText(step)).toBeNull();
    });
    expect(queryByText(copy.tools.moving)).toBeNull();
    expect(getByText(status.stage.paused)).toBeVisible();
    expect(getByText(copy.missed.words)).toBeVisible();
  });

  it.each(["walletDat", "key"] as const)("says what counts now when the date in the answer for %s is over", async (choice) => {
    const { getByText, queryByText } = await opened(choice, "paused");
    expect(queryByText(answers[choice].verdict)).toBeNull();
    expect(getByText(status.stage.paused)).toBeVisible();
    expect(getByText(answers[choice].missed)).toBeVisible();
    expect(getByText(answers[choice].why)).toBeVisible();
  });

  it("still tells people with a public key that a pause doesn't concern them", async () => {
    expect((await opened("key", "paused")).getByText(answers.key.note)).toBeVisible();
  });

  it("keeps the whole advice for shared wallets, which can still move newer ZEC", async () => {
    const { getByText, getByRole } = await opened("multisig", "paused");
    for (const line of [answers.multisig.verdict, answers.multisig.why, ...answers.multisig.steps]) expect(getByText(line)).toBeVisible();
    expect(getByRole("link", { name: copy.tools.foundation })).toBeVisible();
  });

  it("still helps with ZEC that isn't in Sapling", async () => {
    expect((await opened("exchange", "paused")).getByText(answers.exchange.verdict)).toBeVisible();
  });
});

describe("once the date is over", () => {
  it.each(["paused", "reopened", "dropped", "outdated"] as const)("no answer names it as a deadline: %s", (stage) => {
    show(stage, false);
    expect(document.body.textContent).not.toMatch(/before \{date\}/);
    expect(document.body.textContent).not.toContain(copy.missedHeading);
  });

  it.each(["reopened", "dropped"] as const)("shows every step again: %s", async (stage) => {
    const { getByText, queryByText } = await opened("walletDat", stage);
    expect(getByText(status.stage[stage])).toBeVisible();
    for (const step of answers.walletDat.steps) expect(getByText(step)).toBeVisible();
    expect(queryByText(answers.walletDat.missed)).toBeNull();
  });

  it("keeps the deadline until the day itself, also when nobody has entered how the votes ended", async () => {
    const { getByText } = await opened("key", "outdated", true);
    expect(getByText(answers.key.verdict)).toBeVisible();
    expect(getByText(copy.missedHeading)).toBeVisible();
  });
});

describe("the field for an address", () => {
  // From the test vectors of ZIP 316 and the Sapling specification: nobody's money.
  const SAPLING = "zs1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngh9sly";

  beforeEach(async () => {
    global.fetch = jest.fn();
    navigator.sendBeacon = jest.fn();
    show();
    await userEvent.click(button(choices.address.label));
  });

  afterEach(() => {
    expect(global.fetch).not.toHaveBeenCalled();
    expect(navigator.sendBeacon).not.toHaveBeenCalled();
  });

  it("recognises a Sapling address and leads on to what the reader needs", async () => {
    await userEvent.click(field());
    await userEvent.paste(SAPLING);
    expect(screen.getByText(found.sapling.verdict)).toBeVisible();

    const next = within(answer(choices.address.label)).getByRole("button", { name: choices.walletDat.label });
    await userEvent.click(next);
    expect(answer(choices.walletDat.label)).toBeVisible();
    expect(window.location.hash).toBe("#wallet-dat");
  });

  it("says nothing while somebody has only typed the first letters", async () => {
    await userEvent.type(field(), "z");
    expect(screen.queryByText(found.unknown.verdict)).toBeNull();
  });

  it.each([
    ["seed words", "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"],
    ["a secret key", `secret-extended-key-main1q${"q".repeat(200)}`],
  ])("doesn't keep %s and warns", async (_, secret) => {
    await userEvent.click(field());
    await userEvent.paste(secret);
    expect(field()).toHaveValue("");
    expect(document.body.innerHTML).not.toContain(secret);
    expect(screen.getByText(found.secret.verdict)).toBeVisible();
  });

  it("can be emptied", async () => {
    await userEvent.click(field());
    await userEvent.paste(SAPLING);
    await userEvent.click(screen.getByRole("button", { name: copy.answers.address.clear }));
    expect(field()).toHaveValue("");
    expect(field()).toHaveFocus();
    expect(screen.queryByText(found.sapling.verdict)).toBeNull();
  });
});
