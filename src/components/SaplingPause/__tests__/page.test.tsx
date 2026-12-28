import { TextEncoder } from "node:util";
import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import english from "../../../../dictionaries/en.json";
import german from "../../../../dictionaries/de.json";
import * as state from "@/lib/saplingPause/status";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));
jest.mock("@/lib/authAndFetch", () => ({}));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ locale, ...props }: ComponentProps<"a"> & { locale?: string }) => <a data-locale={locale} {...props} />,
}));

const { status, intro, notice } = english.sapling;
const { SAPLING_PAUSE } = state;
const known = { ...SAPLING_PAUSE };

let page: typeof import("@/app/[locale]/sapling/page");
let SaplingNotice: typeof import("../SaplingNotice").default;

beforeAll(async () => {
  globalThis.TextEncoder ??= TextEncoder as typeof globalThis.TextEncoder;
  page = await import("@/app/[locale]/sapling/page");
  ({ default: SaplingNotice } = await import("../SaplingNotice"));
});

/** The page as somebody sees it on a day, with what ZecHub has entered so far. */
function given(day: string, stage: state.Stage) {
  jest.useFakeTimers({ now: new Date(`${day}T12:00:00Z`), doNotFake: ["nextTick", "queueMicrotask", "setImmediate", "setTimeout", "setInterval"] });
  Object.assign(SAPLING_PAUSE, { stage, checked: "2026-12-28", votesEnd: "2027-01-05", pause: "2027-01-12" });
}
const props = (locale: string) => ({ params: Promise.resolve({ locale }) });
const open = async (locale = "en") => render(await page.default(props(locale)));
const description = async (locale = "en") => (await page.generateMetadata(props(locale))).description;
const daysLeft = () => screen.getByText(status.daysLeft).nextElementSibling?.textContent;
const withDates = (text: string) =>
  text.replace("{date}", "12 January 2027").replace("{votes}", "5 January 2027").replace("{checked}", "28 December 2026");

afterEach(() => {
  jest.useRealTimers();
  Object.assign(SAPLING_PAUSE, known);
});

describe("the page", () => {
  it("says that it's only a proposal, and counts the days", async () => {
    given("2026-12-28", "proposed");
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(english.sapling.title);
    expect(screen.getByText(withDates(intro))).toBeInTheDocument();
    expect(screen.getByText(status.stage.proposed)).toBeInTheDocument();
    expect(daysLeft()).toBe("15");
    expect(screen.getByRole("link", { name: status.remind })).toHaveAttribute("href", "/api/sapling-reminder?locale=en");
  });

  it("points to the votes when nobody has entered their result, and still counts the days", async () => {
    given("2027-01-08", "proposed");
    await open();
    expect(screen.getByText(status.stage.outdated)).toBeInTheDocument();
    expect(screen.getByText(withDates(status.text.outdated))).toBeInTheDocument();
    expect(screen.queryByText(withDates(status.text.proposed))).toBeNull();
    expect(screen.getByText(status.safe)).toBeInTheDocument();
    expect(daysLeft()).toBe("4");
  });

  it("offers no reminder for a day that is over", async () => {
    given("2027-01-09", "decided");
    await open();
    expect(screen.queryByRole("link", { name: status.remind })).toBeNull();
    expect(daysLeft()).toBe("3");
  });

  it("no longer speaks of votes that may end one way or the other once it's decided", async () => {
    given("2027-01-07", "decided");
    await open();
    expect(screen.getByText(withDates(status.text.decided))).toBeInTheDocument();
    for (const text of [status.safe, status.steps.pause]) expect(screen.queryByText(text)).toBeNull();
  });

  it("no longer says that moving works once Sapling is paused", async () => {
    given("2027-01-20", "paused");
    await open();
    expect(screen.getAllByText(status.stage.paused).length).toBeGreaterThan(0);
    expect(screen.getByText(withDates(status.text.paused))).toBeInTheDocument();
    for (const text of [status.safe, status.daysLeft, status.steps.pause]) expect(screen.queryByText(text)).toBeNull();
  });

  it.each(["reopened", "dropped"] as const)("has no countdown when the pause is %s", async (stage) => {
    given("2027-01-08", stage);
    await open();
    expect(screen.getByText(withDates(status.text[stage]))).toBeInTheDocument();
    for (const text of [status.safe, status.daysLeft, status.remind, status.steps.pause]) expect(screen.queryByText(text)).toBeNull();
  });

  it("tells search engines the same as its readers", async () => {
    given("2026-12-28", "proposed");
    expect(await description()).toBe(withDates(intro));
    given("2027-01-20", "paused");
    expect(await description()).toBe(withDates(status.text.paused));
  });

  it("says in other languages who translated it, and links the English page", async () => {
    given("2026-12-28", "proposed");
    await open("de");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(german.sapling.title);
    const link = screen.getByRole("link", { name: german.sapling.english });
    expect(link).toHaveAttribute("href", "/sapling");
    expect(link).toHaveAttribute("data-locale", "en");
  });
});

describe("the notice above an article", () => {
  const above = async (path: string) => {
    const element = await SaplingNotice({ path, locale: "en" });
    return element && render(element);
  };

  it("leads to the page", async () => {
    given("2026-12-28", "proposed");
    await above("zcash-tech/nu8");
    expect(screen.getByText(withDates(notice.proposed))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: notice.link })).toHaveAttribute("href", "/sapling");
  });

  it("leads FROST readers straight to their answer", async () => {
    given("2026-12-28", "proposed");
    await above("zcash-tech/frost");
    expect(screen.getByRole("link", { name: notice.link })).toHaveAttribute("href", "/sapling#multisig");
  });

  it("doesn't stand above other articles", async () => {
    given("2026-12-28", "proposed");
    expect(await above("zcash-tech/halo")).toBeNull();
  });
});
