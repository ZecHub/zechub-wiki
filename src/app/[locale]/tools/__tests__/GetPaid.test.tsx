import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import GetPaid from "../GetPaid";

jest.mock("@/lib/zip321", () => ({
  MAX_MEMO_BYTES: 512,
  addressNote: () => null,
  buildZip321Uri: (p: { address: string; amount?: string; message?: string; memo?: string }[]) =>
    `zcash:${p[0].address}?amount=${p[0].amount}${p[0].message ? `&message=${encodeURIComponent(p[0].message)}` : ""}${p[0].memo ? "&memo=X" : ""}`,
  isShieldedAddress: (a: string) => a.startsWith("u1"),
  isTransparentAddress: (a: string) => a.startsWith("t1"),
  validateZip321Payment: () => ({ valid: true }),
}));

const ADDRESS = "u1" + "q".repeat(40);
const wasmProps = {
  wasmReady: true,
  wasmError: null,
  wasmModule: {
    isZcashAddressValid: (address: string) =>
      address.startsWith("u1") || address.startsWith("t1"),
  },
};

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

function fill(label: RegExp | string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function renderGetPaid() {
  return render(<GetPaid {...wasmProps} />);
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("GetPaid", () => {
  it("creates a payment request link and a QR code", async () => {
    renderGetPaid();
    expect(screen.getByRole("tab", { name: "Payment Request" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("button", { name: "0.1 ZEC" }));
    fill(/your payout address/i, ADDRESS);
    await flush();
    fill(/reason \/ note/i, "design work");
    const create = screen.getByRole("button", { name: "Create request link" });
    expect(create).toBeEnabled();
    fireEvent.click(create);
    expect(screen.getByText("Request link ready")).toBeInTheDocument();
    const paymentLink = screen.getByText(new RegExp(`zcash:${ADDRESS}\\?amount=0.1`));
    expect(paymentLink).toHaveTextContent("&memo=X");
    expect(paymentLink).not.toHaveTextContent("&message=");
    expect(screen.getByRole("link", { name: "Open in wallet" })).toHaveAttribute("href", expect.stringContaining("zcash:u1"));
    expect(document.querySelector("svg[aria-label='QR code of the payment link']")).not.toBeNull();
  });

  it("uses a public message when a shielded recipient opts out of the memo", async () => {
    renderGetPaid();
    fireEvent.click(screen.getByRole("button", { name: "0.1 ZEC" }));
    fill(/your payout address/i, ADDRESS);
    await flush();
    fill(/reason \/ note/i, "design work");
    fireEvent.click(screen.getByRole("checkbox"));

    expect(screen.getByText("Note will be public in the payment link.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create request link" }));

    const paymentLink = screen.getByText(new RegExp(`zcash:${ADDRESS}\\?amount=0.1`));
    expect(paymentLink).toHaveTextContent("&message=design%20work");
    expect(paymentLink).not.toHaveTextContent("&memo=X");
  });

  it("keeps the button disabled below the minimum amount", async () => {
    renderGetPaid();
    fill(/requested amount/i, "0.0001");
    fill(/your payout address/i, ADDRESS);
    await flush();
    expect(screen.getByText(/at least 0.0002 ZEC/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create request link" })).toBeDisabled();
  });

  it("needs a title for an invoice", async () => {
    renderGetPaid();
    fireEvent.click(screen.getByRole("tab", { name: "PayLink Invoice" }));
    fill(/requested amount/i, "0.5");
    fill(/your payout address/i, ADDRESS);
    await flush();
    const create = screen.getByRole("button", { name: "Create PayLink" });
    expect(create).toBeDisabled();
    fill(/invoice title/i, "School fees");
    expect(create).toBeEnabled();
    fireEvent.click(create);
    expect(screen.getByText("PayLink ready")).toBeInTheDocument();
    expect(screen.getByText("School fees")).toBeInTheDocument();
  });

  it("warns about transparent addresses", async () => {
    renderGetPaid();
    const transparentAddress = "t1" + "a".repeat(30);
    fill(/requested amount/i, "0.1");
    fill(/your payout address/i, transparentAddress);
    await flush();
    fill(/reason \/ note/i, "design work");
    expect(screen.getByText("Note will be public in the payment link.")).toBeInTheDocument();
    expect(screen.getByText(/transparent address: the amount and your address will be visible/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create request link" }));

    const paymentLink = screen.getByText(new RegExp(`zcash:${transparentAddress}\\?amount=0.1`));
    expect(paymentLink).toHaveTextContent("&message=design%20work");
    expect(paymentLink).not.toHaveTextContent("&memo=X");
  });

  it("rejects an invalid X handle and remembers a valid one", async () => {
    renderGetPaid();
    fill(/who should pay/i, "bad handle");
    expect(screen.getByText(/letters, numbers and underscores/i)).toBeInTheDocument();
    fill(/who should pay/i, "@zooko");
    fill(/requested amount/i, "0.25");
    fill(/your payout address/i, ADDRESS);
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Create request link" }));
    expect(screen.getByText("@zooko")).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem("zechub:get-paid:recent-handles") ?? "[]")).toEqual(["zooko"]);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText(/Recent \(saved in this browser only\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(JSON.parse(window.localStorage.getItem("zechub:get-paid:recent-handles") ?? "[]")).toEqual([]);
  });

  it("shares a short post without the link when the full message is too long", async () => {
    renderGetPaid();
    fill(/who should pay/i, "@zooko");
    fill(/requested amount/i, "0.1");
    fill(/your payout address/i, "u1" + "z".repeat(260));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Create request link" }));
    const share = screen.getByRole("link", { name: /Share on X \(without the link\)/ });
    const href = share.getAttribute("href") ?? "";
    expect(href).toContain("https://x.com/intent/post?text=");
    expect(decodeURIComponent(href)).toContain("The Zcash payment link is in the reply.");
    expect(decodeURIComponent(href)).not.toContain("zcash:");
    expect(screen.getByRole("button", { name: "Copy full message" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download QR" })).toBeInTheDocument();
  });

  it("shares the full message with the link when it fits", async () => {
    renderGetPaid();
    fill(/requested amount/i, "0.1");
    fill(/your payout address/i, ADDRESS);
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Create request link" }));
    const share = screen.getByRole("link", { name: /^Share on X/ });
    expect(decodeURIComponent(share.getAttribute("href") ?? "")).toContain("zcash:u1");
    expect(screen.queryByRole("button", { name: "Copy full message" })).toBeNull();
  });
});
