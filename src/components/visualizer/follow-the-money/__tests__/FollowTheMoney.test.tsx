import { act, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import type { ReactNode } from "react";
import { CASE_ORDER, NOBODY, newCase, type Case, type CaseId } from "@/lib/followTheMoney/cases";
import { renderToString } from "react-dom/server";
import FollowTheMoneyVisualizer, { FIRST_GAME } from "..";
import { caseValues, fill, formatZec, verdict } from "../copy";
import english from "../messages/en.json";

let mockLocale = "en";
jest.mock("next-intl", () => ({ useLocale: () => mockLocale }));
jest.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

const cases = Object.fromEntries(CASE_ORDER.map((id) => [id, newCase(id, FIRST_GAME)])) as Record<CaseId, Case>;

afterEach(() => {
  mockLocale = "en";
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const button = (name: string | RegExp) =>
  screen.getByRole("button", { name: (text) => (typeof name === "string" ? plain(text) === name : name.test(plain(text))) });
const openCase = (id: CaseId) => fireEvent.click(button(new RegExp(`^Case ${CASE_ORDER.indexOf(id) + 1}:`)));
const TEXTS = english.cases;
const told = (text: string, c: Case) => fill(text, caseValues(c, english)).replaceAll("\u00a0", " ");
/** Without the invisible marks around values. */
const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2068\u2069]/g, "").replaceAll("\u00a0", " ");
function label(c: Case, option: string) {
  const { zat, address, line } = c.options.find((o) => o.id === option)!;
  if (option === NOBODY) return "Nobody can tell";
  if (line) return `Line ${line}`;
  const amount = zat === undefined ? "" : plain(formatZec(zat, english));
  return [amount, address].filter(Boolean).join(" to ");
}
function answer(c: Case, option: string) {
  fireEvent.click(screen.getByRole("radio", { name: (name) => plain(name) === label(c, option) }));
  fireEvent.click(button("That's my answer"));
}
const proofLines = () => document.querySelectorAll("[data-proof]");

it("deals the same first game on the server and in every browser", () => {
  expect(renderToString(<FollowTheMoneyVisualizer />)).toBe(renderToString(<FollowTheMoneyVisualizer />));
});

it("shows a case and keeps the solution to itself", () => {
  render(<FollowTheMoneyVisualizer />);
  expect(screen.getByText(TEXTS.salary.question)).toBeInTheDocument();
  expect(screen.getAllByRole("radio")).toHaveLength(cases.salary.options.length);
  expect(button("That's my answer")).toBeDisabled();
  expect(proofLines()).toHaveLength(0);
  expect(screen.queryByText(TEXTS.salary.lesson)).not.toBeInTheDocument();
});

it("follows an address through the whole record", () => {
  render(<FollowTheMoneyVisualizer />);
  const { alice, ledger } = cases.salary;
  const lines = ledger.filter((tx) => [...tx.inputs, ...tx.outputs].some((coin) => coin.address === alice)).length;
  const chips = () => screen.getAllByRole("button", { name: (name) => plain(name) === `Follow Alice, ${alice}` });
  fireEvent.click(chips()[0]);
  for (const chip of chips()) expect(chip).toHaveAttribute("aria-pressed", "true");
  expect(plain(document.querySelector("p[aria-live]")?.textContent)).toContain(`${alice}Lines: ${lines}Received: `);
  fireEvent.click(chips()[0]);
  for (const chip of chips()) expect(chip).toHaveAttribute("aria-pressed", "false");
});

it("explains a right answer and shows the lines that prove it", () => {
  render(<FollowTheMoneyVisualizer />);
  answer(cases.salary, cases.salary.answer);
  expect(screen.getByText("Case solved.")).toBeInTheDocument();
  expect(screen.getByText(told(TEXTS.salary.why, cases.salary))).toBeInTheDocument();
  expect(proofLines()).toHaveLength(3);
  expect(button(/^Case 1: The salary, right$/)).toBeInTheDocument();
});

it("explains a wrong answer just as well", () => {
  render(<FollowTheMoneyVisualizer />);
  openCase("shortcut");
  answer(cases.shortcut, NOBODY);
  expect(screen.getByText("It can be told, and here's how.")).toBeInTheDocument();
  expect(proofLines()).toHaveLength(2);
  expect(button(/^Case 4: The shortcut, wrong$/)).toBeInTheDocument();
});

it("draws one sure line for the shortcut and only guesses for the patient one", () => {
  const { container } = render(<FollowTheMoneyVisualizer />);
  const paths = () => [...container.querySelectorAll("svg[preserveAspectRatio] path")];
  openCase("shortcut");
  expect(paths()).toHaveLength(0);
  answer(cases.shortcut, cases.shortcut.answer);
  expect(paths()).toHaveLength(1);
  expect(paths()[0]).not.toHaveAttribute("stroke-dasharray");
  openCase("patient");
  answer(cases.patient, NOBODY);
  expect(paths()).toHaveLength(cases.patient.candidates.length);
  for (const path of paths()) expect(path).toHaveAttribute("stroke-dasharray");
});

it("gives a hint only when asked, and has two of them", () => {
  render(<FollowTheMoneyVisualizer />);
  const { hint1: first, hint2: second } = TEXTS.salary;
  expect(screen.queryByText(first)).not.toBeInTheDocument();
  fireEvent.click(button("Give me a hint"));
  expect(screen.getByText(first)).toBeInTheDocument();
  expect(screen.queryByText(second)).not.toBeInTheDocument();
  fireEvent.click(button("Another hint"));
  expect(screen.getByText(second)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /hint/i })).not.toBeInTheDocument();
});

it("shows the hints between the question and the answers, where a phone's floating bar can't hide them", () => {
  render(<FollowTheMoneyVisualizer />);
  const [firstAnswer] = screen.getAllByRole("radio");
  const before = (node: HTMLElement) => node.compareDocumentPosition(firstAnswer);
  expect(before(button("Give me a hint"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  fireEvent.click(button("Give me a hint"));
  expect(before(screen.getByText(TEXTS.salary.hint1))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it("shows nothing of a private payment, not even to a screen reader", () => {
  render(<FollowTheMoneyVisualizer />);
  openCase("private");
  const record = screen.getByRole("list", { name: "The public record" });
  expect(within(record).getAllByText("hidden")).toHaveLength(cases.private.ledger.length * 2);
  expect(within(record).queryByRole("button")).not.toBeInTheDocument();
});

it("counts only the cases that can be solved, and starts anew", () => {
  render(<FollowTheMoneyVisualizer />);
  for (const id of CASE_ORDER) {
    openCase(id);
    answer(cases[id], id === "change" ? NOBODY : cases[id].answer);
  }
  expect(plain(document.body.textContent)).toContain("You solved 3 of the 4 cases that can be solved.");
  expect(screen.getByRole("link", { name: "Linkability Check" })).toHaveAttribute("href", "/tools?tool=linkability");
  jest.spyOn(Math, "random").mockReturnValue(0.5);
  fireEvent.click(button("New game, new cases"));
  expect(screen.getByText(TEXTS.salary.question)).toBeInTheDocument();
  expect(screen.getByText(told(TEXTS.salary.story, newCase("salary", 500_000)))).toBeInTheDocument();
  expect(button("Case 1: The salary")).toBeInTheDocument();
});

it("ends right below the last answer, not after the whole record", () => {
  render(<FollowTheMoneyVisualizer />);
  openCase("private");
  answer(cases.private, NOBODY);
  const record = screen.getByRole("list", { name: "The public record" });
  expect(button("New game, new cases").compareDocumentPosition(record)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it("lets the labels of a line read in their own direction, in Arabic too", () => {
  render(<FollowTheMoneyVisualizer />);
  openCase("private");
  const [line] = within(screen.getByRole("list", { name: "The public record" })).getAllByRole("listitem");
  const labels = [...line.querySelectorAll("bdi")].map((label) => plain(label.textContent));
  expect(labels).toEqual(["Line 1", expect.stringMatching(/^Day 1, \d\d:\d\d$/), expect.stringMatching(/^Fee: /)]);
});

it("plays by itself, tells every solution and then hands over", () => {
  jest.useFakeTimers();
  const onComplete = jest.fn();
  render(<FollowTheMoneyVisualizer autoStart onComplete={onComplete} />);
  for (const id of CASE_ORDER) {
    expect(screen.getByText(TEXTS[id].question)).toBeInTheDocument();
    act(() => void jest.advanceTimersByTime(10_000));
    expect(screen.getByText(TEXTS[id].lesson)).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
    act(() => void jest.advanceTimersByTime(11_000));
  }
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it("doesn't give the answer away once somebody thinks for themselves", () => {
  jest.useFakeTimers();
  render(<FollowTheMoneyVisualizer autoStart />);
  fireEvent.click(screen.getByRole("radio", { name: "Nobody can tell" }));
  act(() => void jest.advanceTimersByTime(60_000));
  expect(screen.getByText(TEXTS.salary.question)).toBeInTheDocument();
});

it("keeps the keyboard where the story goes on", () => {
  jest.useFakeTimers();
  render(<FollowTheMoneyVisualizer />);
  answer(cases.salary, cases.salary.answer);
  act(() => void jest.advanceTimersByTime(50));
  expect(document.activeElement).toContainElement(screen.getByText("Case solved."));
  fireEvent.click(button("Next case"));
  act(() => void jest.advanceTimersByTime(50));
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: /The change/ }));
});

it("stops when Play All is stopped", () => {
  jest.useFakeTimers();
  const { rerender } = render(<FollowTheMoneyVisualizer autoStart />);
  rerender(<FollowTheMoneyVisualizer autoStart={false} />);
  act(() => void jest.advanceTimersByTime(60_000));
  expect(screen.getByText(TEXTS.salary.question)).toBeInTheDocument();
});

it("never praises a lucky guess", () => {
  const c = cases.patient;
  expect(verdict(c, NOBODY).good).toBe(true);
  expect(verdict(c, c.truth!)).toEqual({ good: false, text: "luckyGuess" });
  expect(verdict(c, c.candidates.find((id) => id !== c.truth)!).text).toBe("unluckyGuess");
});
