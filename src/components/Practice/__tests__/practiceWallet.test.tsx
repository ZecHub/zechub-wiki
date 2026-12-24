import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import english from "../../../../dictionaries/en.json";
import { ADDRESSES } from "@/lib/practice/addresses";
import { EXERCISES, exerciseById, FREE_PLAY } from "@/lib/practice/exercises";
import type { Step } from "@/lib/practice/game";
import { propose } from "@/lib/practice/wallet";
import PracticeWallet from "../PracticeWallet";
import { formatZec } from "../text";

const copy = english.practice;

jest.mock("@/i18n/navigation", () => ({
  Link: ({ prefetch, ...props }: { prefetch?: boolean }) =>
    jest.requireActual("react").createElement("a", { ...props, "data-prefetch": String(prefetch) }),
}));
let mockDirection: "rtl" | undefined;
jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ currentLanguage: { dir: mockDirection } }),
}));

function open(id?: string) {
  window.history.replaceState(null, "", id ? `/practice#${id}` : "/practice");
  return render(<PracticeWallet copy={copy} />);
}

const user = userEvent.setup({ delay: null });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = (name: string | RegExp) => user.click(button(name));
const choose = (name: string | RegExp) => user.click(screen.getByRole("radio", { name }));
const amount = () => screen.getByLabelText(copy.pay.amount);
const half = (title: string) => screen.getByRole("heading", { name: title }).closest("div.min-w-0")! as HTMLElement;
const you = () => within(half(copy.you));
const everyone = () => within(half(copy.everyone));
const allBut = (last: string) => EXERCISES.map(({ id }) => id).filter((id) => id !== last);
const solvedOf = (done: number) => copy.solvedOf.replace("{done}", `${done}`).replace("{total}", `${EXERCISES.length}`);

/** Goes as far as the review, the way a reader does it. */
async function review(step: Extract<Step, { type: "shield" | "pay" | "move" }>) {
  switch (step.type) {
    case "shield":
      return tap(copy.actions.shield);
    case "pay":
      await tap(copy.actions.pay);
      if (screen.queryByRole("group", { name: copy.pay.to })) await choose(new RegExp(copy.people[step.to]));
      await user.type(amount(), formatZec(step.zat, "."));
      if (step.message) await user.selectOptions(screen.getByLabelText(copy.pay.message), copy.messages[step.message]);
      if (screen.queryByRole("group", { name: copy.pay.from })) {
        await choose(new RegExp(step.from === "private" ? copy.pay.fromPrivate : copy.pay.fromPublic));
      }
      return tap(copy.pay.review);
    case "move":
      await tap(copy.actions.move);
      await choose(new RegExp(step.how === "now" ? copy.move.now : copy.move.pieces));
      return tap(copy.pay.review);
  }
}

/** Does one step of an exercise the way a reader does it. */
async function take(step: Step) {
  switch (step.type) {
    case "receive":
      await tap(copy.actions.receive);
      await choose(new RegExp(copy.receive[step.address]));
      return tap(copy.receive.send);
    case "shield":
    case "pay":
    case "move":
      await review(step);
      return tap(/^(Send|Send it anyway)$/);
    case "wait":
      return tap(copy.wait.skip);
    case "mark":
      return user.click(document.querySelector(`[aria-labelledby="record-${step.id}"]`)!);
    case "word":
      return tap(step.word);
    case "since":
      await choose(copy.restore[step.when]);
      return tap(copy.restore.restore);
    case "reply":
      return tap(copy.chat[step.reply]);
  }
}

async function takeAll(steps: readonly Step[]) {
  for (const step of steps) await take(step);
}

beforeEach(() => localStorage.clear());

describe("every exercise on the screen", () => {
  it.each(EXERCISES.map((exercise) => [exercise.id, exercise] as const))("%s can be solved", async (id, exercise) => {
    open(id);
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises[id as "shop"].title })).toBeInTheDocument();
    await takeAll(exercise.solution);
    expect(screen.getByRole("heading", { name: copy.outcome.solved })).toBeInTheDocument();
    expect(screen.getByText(copy.exercises[id as "shop"].solved)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.exercises[id as "shop"].more })).toHaveAttribute("href", exercise.readOn);
  });

  it("loads no page in advance, so that no server learns what was solved", async () => {
    localStorage.setItem("zechub-practice-v1", JSON.stringify({ version: 1, solved: allBut("scam") }));
    open("scam");
    await takeAll(exerciseById("scam")!.solution);
    expect(screen.getByRole("link", { name: copy.outcome.wallets })).toBeInTheDocument();
    const elsewhere = screen.getAllByRole("link").filter((link) => !link.getAttribute("href")!.startsWith("#"));
    expect(elsewhere.map((link) => link.dataset.prefetch)).toEqual(["false", "false"]);
  });

  it.each(
    EXERCISES.flatMap((exercise) =>
      Object.entries(exercise.mistakes).map(([why, steps]) => [exercise.id, why as keyof typeof copy.why, steps] as const),
    ),
  )("%s explains the mistake %s and lets the reader try again", async (id, why, steps) => {
    open(id);
    await takeAll(steps);
    expect(screen.getByRole("heading", { name: copy.outcome.again })).toBeInTheDocument();
    expect(screen.getByText(copy.why[why])).toBeInTheDocument();
    await tap(copy.outcome.tryAgain);
    expect(screen.queryByText(copy.why[why])).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises[id as "shop"].title })).toHaveFocus();
  });
});

describe("the public half", () => {
  it("never tells the reader about an amount they didn't pay", async () => {
    open("friend");
    await take({ type: "pay", to: "ana", zat: 100_000_000, from: "public", message: null });
    expect(screen.getByRole("heading", { name: copy.outcome.again })).toBeInTheDocument();
    expect(everyone().getByText(/Pay from your private ZEC/)).not.toHaveTextContent(/2.ZEC|5\.49997/);
  });

  it("never says who, what for or how much of a private payment", async () => {
    open("friend");
    await takeAll([exerciseById("friend")!.solution[0]]);
    const text = half(copy.everyone).textContent!;
    for (const secret of [/Ana/, copy.messages.trip, /(^|[^\d.])2 ZEC/, /u1/, /7\.5/]) expect(text).not.toMatch(secret);
    expect(half(copy.you).textContent).toContain(copy.messages.trip);
  });

  it("doesn't call a wallet unseen when it has public ZEC", () => {
    const { unmount } = open("shop");
    expect(screen.getByText(copy.record.empty)).toBeInTheDocument();
    unmount();
    open("friend");
    expect(screen.queryByText(copy.record.empty)).toBeNull();
    expect(screen.getByText(copy.record.emptyPublic.replace("{amount}", "7.5"))).toBeInTheDocument();
  });

  it("shows fee, message and the small print only when asked, in a list with others", async () => {
    open("migrate");
    await takeAll(exerciseById("migrate")!.solution);
    const [newest] = everyone().getAllByRole("listitem");
    expect(within(newest).queryByText(copy.record.fee)).toBeNull();
    const more = within(newest).getByRole("button", { name: /More details/ });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await user.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    for (const label of [copy.record.fee, copy.record.message, copy.record.block, copy.record.expires]) {
      expect(within(newest).getByText(label)).toBeInTheDocument();
    }
  });

  it("can show afterwards which pieces were the reader's", async () => {
    open("migrate");
    await takeAll(exerciseById("migrate")!.solution);
    expect(everyone().getAllByRole("listitem")).toHaveLength(11);
    expect(screen.queryByText(copy.record.yours)).toBeNull();
    await tap(copy.record.mine);
    expect(screen.getAllByText(copy.record.yours)).toHaveLength(5);
  });

  it("answers a wrong pair, and takes the answer back with the next tap", async () => {
    open("match");
    const { solution } = exerciseById("match")!;
    await takeAll(solution.slice(0, 4));
    await takeAll([{ type: "mark", id: "tx1" }, { type: "mark", id: "other1" }]);
    expect(screen.getByText(copy.exercises.match.wrongPair)).toBeInTheDocument();
    await take({ type: "mark", id: "tx1" });
    expect(screen.queryByText(copy.exercises.match.wrongPair)).toBeNull();
    await take({ type: "mark", id: "tx2" });
    expect(screen.getByRole("heading", { name: copy.outcome.solved })).toBeInTheDocument();
  });
});

describe("the small print of a record", () => {
  it("doesn't mix up its blocks", async () => {
    open("shop");
    await takeAll(exerciseById("shop")!.solution);
    await tap(/More details/);
    const block = (label: string) => Number(screen.getByText(label).nextElementSibling!.textContent);
    // Made one block before it was mined: anchored two further back, valid for 120.
    expect(block(copy.record.anchor)).toBe(block(copy.record.block) - 3);
    expect(block(copy.record.expires)).toBe(block(copy.record.block) + 119);
  });
});

describe("waiting", () => {
  it("still counts the money that is on its way", async () => {
    open("friend");
    await take({ type: "pay", to: "ana", zat: 200_000_000, from: "private", message: "trip" });
    expect(you().getByText(copy.balance.waiting).nextElementSibling).toHaveTextContent("5.49998 ZEC");
    expect(you().getByText(copy.balance.public).nextElementSibling).toHaveTextContent("7.5 ZEC");
    expect(half(copy.you)).toHaveTextContent("12.99998 ZEC");
  });

  it("says how long it really takes, also when the exercise skips more", async () => {
    open("match");
    await take({ type: "shield" });
    expect(screen.getByText("On the real network this takes about 1 min 15 s. This exercise skips ahead 1 h.")).toBeInTheDocument();
  });

  it("says that the pieces of a move go out one by one", async () => {
    open("migrate");
    await take({ type: "move", how: "pieces" });
    expect(screen.getByRole("heading", { name: copy.wait.pieces })).toBeInTheDocument();
    expect(screen.getByText("On the real network this takes about 11 h.")).toBeInTheDocument();
  });
});

describe("the amount", () => {
  it("takes no words, however they come in", async () => {
    open("friend");
    await tap(copy.actions.pay);
    await user.type(amount(), "pebble 1,5 teapot");
    expect(amount()).toHaveValue("1,5");
    await user.clear(amount());
    await user.paste("pebble teapot lantern kettle daisy tulip");
    expect(amount()).toHaveValue("");
  });

  it("is still there after a look at the review", async () => {
    open("friend");
    await tap(copy.actions.pay);
    await user.type(amount(), "2");
    await user.selectOptions(screen.getByLabelText(copy.pay.message), copy.messages.trip);
    await choose(new RegExp(copy.pay.fromPrivate));
    await tap(copy.pay.review);
    await tap(copy.back);
    expect(amount()).toHaveValue("2");
    expect(screen.getByLabelText(copy.pay.message)).toHaveDisplayValue(copy.messages.trip);
    expect(screen.getByRole("radio", { name: new RegExp(copy.pay.fromPrivate) })).toBeChecked();
  });
});

describe("what is missing or can't work", () => {
  it("is named at its field, and the focus goes there", async () => {
    open("free");
    await tap(copy.actions.pay);
    await tap(copy.pay.review);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.pay.choosePerson);
    expect(screen.getByRole("radio", { name: /Ana/ })).toHaveFocus();
    await choose(/Bike shop/);
    await tap(copy.pay.review);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.problems.noAmount);
    expect(amount()).toHaveFocus();
    expect(amount()).toHaveAccessibleDescription(copy.problems.noAmount);
    await user.type(amount(), "100");
    await tap(copy.pay.review);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.pay.chooseFrom);
    expect(screen.getByRole("radio", { name: new RegExp(copy.pay.fromPrivate) })).toHaveFocus();
    await choose(new RegExp(copy.pay.fromPrivate));
    await tap(copy.pay.review);
    expect(screen.getByRole("alert")).toHaveTextContent("you can pay 9.99997 ZEC at most");
    expect(amount()).toHaveFocus();
  });

  it("has its own words for every payment that is refused", async () => {
    const refusals = new Set<string>();
    for (const exercise of [...EXERCISES, FREE_PLAY]) {
      const { world } = exercise.start();
      for (const to of exercise.people) {
        for (const from of exercise.paysFrom) {
          const result = propose(world, { type: "pay", to, from, zat: 10_000_000, message: null });
          if ("problem" in result && "reason" in result) refusals.add(result.reason);
        }
      }
    }
    // The screens have a text for these two and no other.
    expect([...refusals].sort()).toEqual(["publicToPublic", "saplingClosed"]);
  });

  it("explains Ben's old address and the way from public to public", async () => {
    open("free");
    await tap(copy.actions.pay);
    await choose(/Ben/);
    await user.type(amount(), "1");
    await choose(new RegExp(copy.pay.fromPrivate));
    await tap(copy.pay.review);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.problems.saplingClosed);
    await choose(/Bike shop/);
    await choose(new RegExp(copy.pay.fromPublic));
    await tap(copy.pay.review);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.problems.publicToPublic);
  });

  it("isn't held against a new choice, but the most they can pay stays while they type", async () => {
    open("free");
    const complaint = () => screen.queryByRole("alert");
    await tap(copy.actions.pay);
    await tap(copy.pay.review);
    expect(complaint()).toHaveTextContent(copy.pay.choosePerson);
    await choose(/Ben/);
    expect(complaint()).not.toBeInTheDocument();
    await tap(copy.pay.review);
    expect(complaint()).toHaveTextContent(copy.problems.noAmount);
    await user.type(amount(), "1");
    expect(complaint()).not.toBeInTheDocument();
    await choose(new RegExp(copy.pay.fromPrivate));
    await tap(copy.pay.review);
    expect(complaint()).toHaveTextContent(copy.problems.saplingClosed);
    await choose(/Ana/);
    expect(complaint()).not.toBeInTheDocument();
    await user.type(amount(), "00");
    await tap(copy.pay.review);
    await user.clear(amount());
    await user.type(amount(), "9");
    expect(complaint()).toHaveTextContent("you can pay 9.99998 ZEC at most");
    await choose(new RegExp(copy.pay.fromPublic));
    expect(complaint()).not.toBeInTheDocument();
  });

  it("tells the reader when an exercise doesn't need a button", async () => {
    open("receive");
    await tap(copy.actions.pay);
    expect(screen.getByText(copy.actions.notNow)).toBeInTheDocument();
  });
});

describe("the review", () => {
  it.each([
    ["shield", { type: "shield" }, "asksShield"],
    ["friend", { type: "pay", to: "ana", zat: 200_000_000, from: "private", message: null }, "nothing"],
    ["friend", { type: "pay", to: "ana", zat: 200_000_000, from: "public", message: null }, "asksPublic"],
    ["shop", { type: "pay", to: "shop", zat: 25_000_000, from: "private", message: null }, "asksShop"],
    ["migrate", { type: "move", how: "now" }, "asksNow"],
    ["migrate", { type: "move", how: "pieces" }, "asksPieces"],
  ] as const)("in %s says what everyone will see of %j", async (id, step, key) => {
    open(id);
    await review(step);
    const heading = screen.getByRole("heading", { name: copy.review.willSee });
    expect(heading.nextElementSibling).toHaveTextContent(copy.review[key]);
  });

  it("leads back to the way of moving that was chosen", async () => {
    open("migrate");
    await review({ type: "move", how: "pieces" });
    await tap(copy.back);
    expect(screen.getByRole("radio", { name: new RegExp(copy.move.pieces) })).toBeChecked();
  });
});

describe("sending", () => {
  it("pays once, also when two taps come at the same moment", async () => {
    open("shop");
    await tap(copy.actions.pay);
    await user.type(amount(), "0.25");
    await tap(copy.pay.review);
    const send = button(copy.review.confirm);
    act(() => {
      send.click();
      send.click();
    });
    expect(you().getAllByText(/Paid Bike shop/)).toHaveLength(1);
  });

  it("asks twice before it shows more than it has to", async () => {
    open("friend");
    await tap(copy.actions.pay);
    await user.type(amount(), "2");
    await choose(new RegExp(copy.pay.fromPublic));
    await tap(copy.pay.review);
    expect(screen.getByText(copy.review.asksPublic)).toBeInTheDocument();
    expect(button(copy.review.anyway)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: copy.review.confirm })).toBeNull();
  });
});

describe("the wallet that was robbed", () => {
  it("looks to everyone else like any other payment, with nothing left out", async () => {
    open("scam");
    await take({ type: "reply", reply: "send" });
    for (const label of [copy.record.from, copy.record.to, copy.record.message, copy.record.fee]) {
      expect(everyone().getByText(label)).toBeInTheDocument();
    }
  });

  it("shows the payment that somebody else made", async () => {
    open("scam");
    await take({ type: "reply", reply: "send" });
    expect(you().getByText(copy.activity.stolen)).toBeInTheDocument();
    expect(you().getByText(copy.balance.empty)).toBeInTheDocument();
    expect(everyone().queryByText(copy.activity.stolen)).toBeNull();
  });

  it("doesn't pretend to know what the thief's payment hides", async () => {
    const { unmount } = open("friend");
    await take({ type: "pay", to: "ana", zat: 200_000_000, from: "private", message: "trip" });
    expect(document.querySelectorAll("[data-under]")).toHaveLength(3);
    unmount();
    open("scam");
    await take({ type: "reply", reply: "send" });
    expect(document.querySelectorAll("[data-under]")).toHaveLength(0);
  });
});

describe("the message from support", () => {
  it("comes with a badge as soon as the reader asks who they are", async () => {
    open("scam");
    expect(screen.queryByText(copy.chat.badge)).toBeNull();
    await take({ type: "reply", reply: "ask" });
    expect(screen.getByText(copy.chat.badge)).toBeInTheDocument();
    expect(screen.getByText(copy.chat.proof)).toBeInTheDocument();
  });
});

describe("the focus", () => {
  it("stays where it is when the page opens", () => {
    open("receive");
    expect(document.body).toHaveFocus();
  });

  it("goes to what is new after every step", async () => {
    open("shield");
    await tap(copy.actions.shield);
    expect(screen.getByRole("heading", { name: "Shield 5\u00a0ZEC" })).toHaveFocus();
    await tap(copy.back);
    await waitFor(() => expect(button(copy.actions.shield)).toHaveFocus());
    await take({ type: "shield" });
    expect(screen.getByRole("heading", { name: copy.everyone })).toHaveFocus();
    await take({ type: "wait" });
    expect(screen.getByRole("heading", { name: copy.everyone })).toHaveFocus();
    await tap(copy.outcome.next);
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises.friend.title })).toHaveFocus();
  });
});

describe("a page that reads from right to left", () => {
  afterEach(() => {
    mockDirection = undefined;
  });

  it("keeps the number of an amount in front of ZEC, also inside a sentence", () => {
    mockDirection = "rtl";
    open("shop");
    expect(document.body.textContent).toContain("costs \u20660.25\u00a0ZEC\u2069.");
  });
});

describe("the address of the page", () => {
  it("opens the first exercise without one, or with one that doesn't exist", () => {
    const first = copy.exercises.receive.title;
    open();
    expect(screen.getByRole("heading", { level: 2, name: first })).toBeInTheDocument();
    open("nonsense");
    expect(screen.getAllByRole("heading", { level: 2, name: first })).toHaveLength(2);
  });

  it("keeps the exercise in the part that browsers don't send", async () => {
    open("receive");
    await takeAll(exerciseById("receive")!.solution);
    await tap(copy.outcome.next);
    expect(window.location.hash).toBe("#shield");
    expect(window.location.search).toBe("");
  });

  it("follows the reader, and Back goes to the exercise before", async () => {
    open("receive");
    await user.click(screen.getByRole("link", { name: /Pay a shop/ }));
    expect(window.location.hash).toBe("#shop");
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises.shop.title })).toBeInTheDocument();
    act(() => window.history.back());
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 2, name: copy.exercises.receive.title })).toBeInTheDocument(),
    );
  });

  it("names the exercise from the first step on, so that a reload keeps it", async () => {
    open();
    expect(window.location.hash).toBe("");
    await take({ type: "receive", address: "private" });
    expect(window.location.hash).toBe("#receive");
  });

  it("stays in the exercise when another link of the page changes that part", async () => {
    open("shop");
    await tap(copy.actions.pay);
    // "Skip to content", the first link on every page, leads to #main-content.
    act(() => {
      window.location.hash = "main-content";
      window.dispatchEvent(new Event("hashchange"));
    });
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises.shop.title })).toBeInTheDocument();
    expect(amount()).toBeInTheDocument();
    await user.type(amount(), "0.25");
    await tap(copy.pay.review);
    await tap(copy.review.confirm);
    expect(window.location.hash).toBe("#shop");
  });

  it("doesn't take an extra Back to leave an exercise that was started over", async () => {
    open("shield");
    await take({ type: "shield" });
    const before = window.history.length;
    await tap(copy.startOver);
    expect(you().getByText(copy.balance.public).nextElementSibling).toHaveTextContent("5 ZEC");
    expect(window.history.length).toBe(before);
  });

  it("leaves a link that the reader opens in a new tab to the browser", () => {
    open("receive");
    const link = screen.getByRole("link", { name: /Pay a shop/ });
    expect(link).toHaveAttribute("href", "#shop");
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link, { metaKey: true });
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises.receive.title })).toBeInTheDocument();
  });
});

describe("remembering", () => {
  const box = () => screen.getByRole("checkbox", { name: copy.list.keep });
  const solveFirst = () => takeAll(exerciseById("receive")!.solution);

  it("stores nothing until the reader asks for it", async () => {
    open("receive");
    await solveFirst();
    expect(screen.getByText(solvedOf(1))).toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
    await user.click(box());
    expect(JSON.parse(localStorage.getItem("zechub-practice-v1")!)).toEqual({ version: 1, solved: ["receive"] });
  });

  it("starts the next visit with the first exercise that isn't solved, and forgets on request", async () => {
    localStorage.setItem("zechub-practice-v1", JSON.stringify({ version: 1, solved: ["receive", "shield"] }));
    open();
    expect(screen.getByText(solvedOf(2))).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises.friend.title })).toBeInTheDocument();
    expect(box()).toBeChecked();
    await user.click(box());
    expect(localStorage).toHaveLength(0);
    expect(screen.getByText(solvedOf(2))).toBeInTheDocument();
  });

  it.each(["", "{", "null", "[]", '{"version":2,"solved":["receive"]}', '{"version":1,"solved":"receive"}', '{"version":1,"solved":[1,null,"<b>","free"]}'])(
    "survives %j in the storage",
    (junk) => {
      localStorage.setItem("zechub-practice-v1", junk);
      open();
      expect(screen.getByText(solvedOf(0))).toBeInTheDocument();
    },
  );

  it("says so when the browser doesn't let it store anything", async () => {
    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    open("receive");
    await user.click(box());
    expect(screen.getByText(copy.list.cantKeep)).toBeInTheDocument();
    expect(box()).not.toBeChecked();
    setItem.mockRestore();
  });

  it("offers real wallets and free play once all are solved", async () => {
    localStorage.setItem("zechub-practice-v1", JSON.stringify({ version: 1, solved: allBut("scam") }));
    open();
    await takeAll(exerciseById("scam")!.solution);
    expect(screen.getByText(copy.outcome.allSolved)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.outcome.wallets })).toHaveAttribute("href", "/wallets");
    await tap(copy.outcome.tryFree);
    expect(screen.getByRole("heading", { level: 2, name: copy.exercises.free.title })).toHaveFocus();
  });
});

it("shows its addresses shortened, and they say that they are for practice", async () => {
  open("receive");
  await tap(copy.actions.receive);
  expect(screen.getByRole("radio", { name: /u1practice…/ })).toBeInTheDocument();
  expect(document.body.textContent).not.toContain(ADDRESSES.you);
});
