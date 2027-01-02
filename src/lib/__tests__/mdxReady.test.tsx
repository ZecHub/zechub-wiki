import { render } from "@testing-library/react";
import MdxReady from "@/components/MdxReady";

// An article arrives after the page around it. By then the router has already looked for the section
// that a link such as /glossary-and-faqs/zcash-library#v asks for, and left the reader at the top.
const jumped = jest.fn();
/** Opens an article whose sections start this far down in the window. */
const open = (hash: string, top = 4000) => {
  window.history.replaceState(null, "", `/page${hash}`);
  Element.prototype.getBoundingClientRect = () => ({ top }) as DOMRect;
  render(
    <>
      <h2 id="v">V</h2>
      <h2 id="übersicht">Übersicht</h2>
      <MdxReady />
    </>,
  );
};

beforeEach(() => {
  jumped.mockClear();
  Element.prototype.scrollIntoView = function (this: Element, how) {
    jumped(this.id, how);
  };
});

it.each([
  ["#v", "v"],
  ["#%C3%BCbersicht", "übersicht"],
])("goes to the section in the address %s once the article is there", (hash, id) => {
  open(hash);
  // Straight there: pictures that load during a slow scroll would push the section away.
  expect(jumped.mock.calls).toEqual([[id, { behavior: "instant" }]]);
});

it.each([80, -500])("leaves readers alone who are there already, or have read on (%d px)", (top) => {
  open("#v", top);
  expect(jumped).not.toHaveBeenCalled();
});

it.each(["", "#", "#nothing-here", "#100%"])("does nothing for %p", (hash) => {
  open(hash);
  expect(jumped).not.toHaveBeenCalled();
});
