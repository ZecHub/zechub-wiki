import { fireEvent, render, screen } from "@testing-library/react";
import GlossaryWord from "@/components/MdxComponents/GlossaryWord";

const word = (
  <p>
    Share your{" "}
    <GlossaryWord term="Viewing Key" definition="Lets you view a balance, not spend it." href="/glossary-and-faqs/zcash-library#v" library="Zcash Library">
      viewing keys
    </GlossaryWord>
    .
  </p>
);
const link = () => screen.getByRole("link", { name: "viewing keys" });

/** jsdom has no popovers. This is as much of one as the component uses. */
function withPopovers() {
  const shown = new Set<HTMLElement>();
  Object.assign(HTMLElement.prototype, {
    showPopover(this: HTMLElement) {
      shown.add(this);
    },
    hidePopover(this: HTMLElement) {
      shown.delete(this);
      this.dispatchEvent(Object.assign(new Event("toggle"), { newState: "closed" }));
    },
  });
  return shown;
}
afterEach(() => {
  for (const name of ["showPopover", "hidePopover"]) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
});

it("is a link to the Library for browsers without pop-ups, and nothing more until it's tapped", () => {
  render(word);
  expect(link()).toHaveAttribute("href", "/glossary-and-faqs/zcash-library#v");
  expect(document.body).toHaveTextContent("Share your viewing keys.");
  expect(fireEvent.click(link())).toBe(true);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("shows the explanation with a way to the Library, and closes on the second tap", () => {
  const shown = withPopovers();
  render(word);
  expect(fireEvent.click(link())).toBe(false);
  const card = screen.getByRole("dialog", { name: "Viewing Key" });
  expect(shown.has(card)).toBe(true);
  expect(card).toHaveFocus();
  expect(card).toHaveTextContent("Lets you view a balance, not spend it.");
  expect(screen.getByRole("link", { name: "Zcash Library" })).toHaveAttribute("href", "/glossary-and-faqs/zcash-library#v");
  fireEvent.click(link());
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("still opens the Library in a new tab with Ctrl, Cmd or Shift", () => {
  withPopovers();
  render(word);
  for (const key of ["ctrlKey", "metaKey", "shiftKey"]) expect(fireEvent.click(link(), { [key]: true })).toBe(true);
  expect(screen.queryByRole("dialog")).toBeNull();
});
