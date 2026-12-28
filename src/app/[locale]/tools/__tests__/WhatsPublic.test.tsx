import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { bech32m } from "bech32";
import type { AnchorHTMLAttributes } from "react";
import { EXAMPLE_FACTS } from "@/lib/whatsPublic/example";
import { encodeBase58Check } from "@/lib/whatsPublic/input";
import { f4jumble } from "@/lib/zip316/f4jumble";
import WhatsPublic from "../WhatsPublic";

jest.mock("@/i18n/navigation", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
}));

// All made up.
const bytes = (length: number, value: number) => new Uint8Array(length).fill(value);
const PUBLIC = encodeBase58Check([0x1c, 0xb8], bytes(20, 7));
const TXID = "ab".repeat(32);
const SEED = Array.from({ length: 24 }, (_, k) => ["zebra", "apple", "river"][k % 3]).join(" ");
function unified(items: [number, Uint8Array][]) {
  const raw = [...items.flatMap(([type, item]) => [type, item.length, ...item]), "u".charCodeAt(0), ...bytes(15, 0)];
  return bech32m.encode("u", bech32m.toWords(f4jumble(Uint8Array.from(raw))), 2000);
}
const PRIVATE = unified([[3, bytes(43, 3)]]);
const MIXED = unified([[0, bytes(20, 7)], [3, bytes(43, 3)]]);

const request = jest.fn();
const answer = (body: unknown, ok = true) => ({ ok, json: async () => body });
beforeEach(() => {
  request.mockReset();
  global.fetch = request as unknown as typeof fetch;
});

const field = () => screen.getByLabelText<HTMLTextAreaElement>("Your address or transaction ID");
const paste = (value: string) => fireEvent.change(field(), { target: { value } });
const press = (name = "Show me what the world sees") => fireEvent.click(screen.getByRole("button", { name }));

it("tells what a public address gives away", async () => {
  request.mockResolvedValue(answer({ address: EXAMPLE_FACTS }));
  render(<WhatsPublic />);
  paste(PUBLIC);
  expect(request).not.toHaveBeenCalled();
  press();
  expect(await screen.findByText("Anyone in the world can read this about your address")).toBeInTheDocument();
  expect(screen.getByText(/6 more addresses very likely have the same owner/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "What you can do" })).toBeInTheDocument();
  expect(request).toHaveBeenCalledTimes(1);
});

it("reads from left to right on Arabic and Persian pages too, because the text is English", () => {
  render(<div dir="rtl"><WhatsPublic /></div>);
  expect(field().form).toHaveAttribute("dir", "ltr");
  expect(field().form).toHaveAttribute("lang", "en");
});

it("keeps the address out of the URL", async () => {
  request.mockResolvedValue(answer({ address: EXAMPLE_FACTS }));
  render(<WhatsPublic />);
  paste(PUBLIC);
  press();
  await screen.findByText("What you have");
  const [url, init] = request.mock.calls[0];
  expect(url).toBe("/api/zecblock/public-view");
  expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ address: PUBLIC }) });
  expect(window.location.href).not.toContain(PUBLIC);
});

it("never sends a private address", async () => {
  render(<WhatsPublic />);
  paste(PRIVATE);
  press();
  expect(screen.getByText("Nobody can read anything about a private address")).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});

it.each([
  ["seed words", SEED, "Careful, that looks like seed words or a private key"],
  ["a private key", encodeBase58Check([0x80], bytes(32, 4)), "Careful, that looks like seed words or a private key"],
  ["a viewing key", "uview1qqqqqqqq", "That's a viewing key, not an address"],
])("removes %s at once and never sends it", (_name, secret, warning) => {
  render(<WhatsPublic />);
  paste(secret);
  expect(screen.getByText(warning)).toBeInTheDocument();
  expect(field().value).toBe("");
  expect(document.body.innerHTML).not.toContain(secret);
  expect(request).not.toHaveBeenCalled();
});

it("asks before it sends the public part of a mixed address, and only that part", async () => {
  request.mockResolvedValue(answer({ address: EXAMPLE_FACTS }));
  render(<WhatsPublic />);
  paste(MIXED);
  press();
  expect(screen.getByText("This address has a private part and a public one")).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
  press("Look up the public part");
  await screen.findByText("What you have");
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ address: PUBLIC });
});

it("reads a transaction", async () => {
  const transaction = { type: "private", time: 1_790_000_000, feeZat: 3000, privateZat: 0, publicInZat: 0, publicOutZat: 0, senders: 0, receivers: 0, match: null };
  request.mockResolvedValue(answer({ transaction }));
  render(<WhatsPublic />);
  paste(TXID.toUpperCase());
  press();
  expect(await screen.findByText("This payment is private")).toBeInTheDocument();
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ txid: TXID });
  expect(screen.queryByText("What you can do")).not.toBeInTheDocument();
});

it("explains a typing mistake without asking anybody", () => {
  render(<WhatsPublic />);
  paste(PUBLIC.slice(0, -1) + (PUBLIC.endsWith("a") ? "b" : "a"));
  press();
  expect(screen.getByText(/typing mistake/)).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});

it.each([
  ["not-found", /The chain doesn't know this one/],
  ["busy", /Too many people/],
  ["too-fast", /a lot of questions/],
  ["unavailable", /can't be loaded right now/],
])("explains the problem %s", async (error, text) => {
  request.mockResolvedValue(answer({ error }, false));
  render(<WhatsPublic />);
  paste(PUBLIC);
  press();
  expect(await screen.findByText(text)).toBeInTheDocument();
});

it("warns that an unknown transaction ID may have been a private key", async () => {
  request.mockResolvedValue(answer({ error: "not-found" }, false));
  render(<WhatsPublic />);
  paste(PUBLIC);
  press();
  await screen.findByText(/The chain doesn't know this one/);
  expect(screen.queryByText(/private key/)).not.toBeInTheDocument();
  paste(TXID);
  press();
  expect(await screen.findByText(/If that was a private key and not a transaction ID, move your ZEC/)).toBeInTheDocument();
});

it("explains a lost connection", async () => {
  request.mockRejectedValue(new Error("offline"));
  render(<WhatsPublic />);
  paste(PUBLIC);
  press();
  expect(await screen.findByText(/can't be loaded right now/)).toBeInTheDocument();
});

it("doesn't show an old answer under a new address", async () => {
  let finish: (value: unknown) => void = () => {};
  request.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  render(<WhatsPublic />);
  paste(PUBLIC);
  press();
  paste(PRIVATE);
  press();
  finish(answer({ address: EXAMPLE_FACTS }));
  await waitFor(() => expect(request.mock.calls[0][1].signal.aborted).toBe(true));
  await Promise.resolve();
  expect(screen.getByText("Nobody can read anything about a private address")).toBeInTheDocument();
  expect(screen.queryByText("What you have right now")).not.toBeInTheDocument();
  expect(screen.queryByText("Anyone in the world can read this about your address")).not.toBeInTheDocument();
});

it("has examples that need no request", () => {
  render(<WhatsPublic />);
  press("public address");
  expect(screen.getByText("A made-up example. No real person's address.")).toBeInTheDocument();
  press("private address");
  expect(screen.getByText("Nobody can read anything about a private address")).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});
