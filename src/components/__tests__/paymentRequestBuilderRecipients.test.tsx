import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PaymentRequestBuilder from "@/app/[locale]/tools/PaymentRequestBuilder";

// The real hook fetches and instantiates the zaddr WASM parser, which jsdom
// can't do. A stub that accepts transparent mainnet addresses is enough here.
const mockWasmModuleRef = {
  current: {
    isZcashAddressValid: (addr: string) => /^t[13]/.test(addr),
    getZcashAddressType: () => "p2pkh",
  },
};
jest.mock("@/app/[locale]/tools/hooks/useWasm", () => ({
  useWasm: () => ({
    wasmError: null,
    wasmReady: true,
    wasmMmoduleRef: mockWasmModuleRef,
  }),
}));

const FIRST = "t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs";
const SECOND = "t3JZcvsuaXE6ygokL4XUiZSTrQBUoPYFnXJ";
const ADDRESS_PLACEHOLDER = /u1\.\.\., utest\.\.\., t1\.\.\./;

async function addTwoRecipients(user: ReturnType<typeof userEvent.setup>) {
  render(<PaymentRequestBuilder />);
  await user.type(screen.getByPlaceholderText(ADDRESS_PLACEHOLDER), FIRST);
  await waitFor(() =>
    expect(screen.getByPlaceholderText("0.00")).toBeEnabled(),
  );
  await user.click(screen.getByRole("button", { name: "+ Add recipient" }));
  await user.type(screen.getByPlaceholderText(ADDRESS_PLACEHOLDER), SECOND);
  await waitFor(() =>
    expect(screen.getByPlaceholderText("0.00")).toBeEnabled(),
  );
}

describe("Payment Request builder recipient headers", () => {
  beforeAll(() => {
    // addPayment() scrolls the new recipient into view; jsdom has no layout.
    Element.prototype.scrollIntoView = jest.fn();
  });

  it("renders each collapsed recipient header as a button that reports its state", async () => {
    const user = userEvent.setup();
    await addTwoRecipients(user);

    const first = screen.getByRole("button", { name: /t1Hsc1LR8yKn/ });
    const second = screen.getByRole("button", { name: /t3JZcvsuaXE6/ });
    expect(first).toHaveAttribute("type", "button");
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(second).toHaveAttribute("aria-expanded", "true");
    // The Remove control must not end up nested inside a header button.
    expect(first.querySelector("button")).toBeNull();
    expect(second.querySelector("button")).toBeNull();
  });

  it("lets a keyboard user reach an earlier recipient and reopen it with Enter", async () => {
    const user = userEvent.setup();
    await addTwoRecipients(user);

    // Focus is in recipient 2's address field; go back to recipient 1.
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: /t3JZcvsuaXE6/ })).toHaveFocus();
    await user.tab({ shift: true });
    const first = screen.getByRole("button", { name: /t1Hsc1LR8yKn/ });
    expect(first).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(first).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByPlaceholderText(ADDRESS_PLACEHOLDER)).toHaveValue(FIRST);
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
  });
});
