import { SAPLING_LINKS } from "./status";

/** What somebody may have. Each answer can be linked: /sapling#wallet-dat opens the one for a wallet.dat. */
export const CHOICES = ["wallet", "words", "walletDat", "key", "address", "hardware", "exchange", "multisig", "unsure"] as const;
export type Choice = (typeof CHOICES)[number];

export const anchorOf = (choice: Choice) => choice.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
export const choiceAt = (hash: string): Choice | undefined => CHOICES.find((choice) => `#${anchorOf(choice)}` === hash);

/** act: before the date. look: only a look tells. fine: nothing to do. */
export type Tone = "act" | "look" | "fine";

/** Only tools that were checked: they know NU8, their source is open, and the wiki already recommends them. */
export const TOOLS = {
  zodl: { name: "ZODL", version: "3.24.0", systems: "iPhone, Android", href: "https://zodl.com/" },
  zkool: { name: "Zkool", version: "6.42.0", systems: "iPhone, Android, Mac, Windows, Linux", href: "https://hhanh00.github.io/zkool2/" },
  argos: { name: "Argos", version: "2.1.0", systems: "Mac, Windows, Linux", href: "https://argos.sovright.com/" },
} as const;
export type Tool = keyof typeof TOOLS;

export const LINKS = {
  moving: "/using-zcash/moving-out-of-sapling",
  guide: "/using-zcash/recovering-funds",
  forum: SAPLING_LINKS.forum,
  foundation: SAPLING_LINKS.foundation,
  others: SAPLING_LINKS.wallets,
} as const;

interface Answer {
  tone: Tone;
  tools?: Tool[];
  links?: (keyof typeof LINKS)[];
  /** Seed words are what the planned way back needs, so these answers share one text. */
  missed?: "words";
  /** The verdict names the date, so it's only right before it. */
  dated?: true;
  /** The steps that still lead somewhere while Sapling is paused. Without it, all of them do. */
  stepsInPause?: number[];
}

export const ANSWERS: Record<Choice, Answer> = {
  wallet: { tone: "look", tools: ["zodl", "zkool"], links: ["moving", "others"], missed: "words", stepsInPause: [0, 1, 3] },
  words: { tone: "look", tools: ["zodl", "zkool", "argos"], links: ["moving", "guide", "forum"], missed: "words", stepsInPause: [0, 1, 2, 3] },
  walletDat: { tone: "act", tools: ["argos", "zodl", "zkool"], links: ["guide"], dated: true, stepsInPause: [0, 3] },
  key: { tone: "act", tools: ["argos", "zodl", "zkool"], links: ["guide"], dated: true, stepsInPause: [] },
  address: { tone: "look" },
  hardware: { tone: "fine", links: ["forum"], missed: "words" },
  exchange: { tone: "fine" },
  multisig: { tone: "act", links: ["foundation"] },
  unsure: { tone: "look", links: ["forum"] },
};
