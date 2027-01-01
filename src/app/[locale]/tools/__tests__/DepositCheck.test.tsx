import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import DepositCheck from "../DepositCheck";
import type { DepositRecord, DepositService } from "@/lib/canishield";

const SERVICES: DepositService[] = [
  { slug: "binance", name: "Binance", kind: "exchange", hasRecord: true },
  { slug: "stealthex", name: "StealthEX", kind: "swap", hasRecord: true },
];

const record = (service: DepositService): DepositRecord => ({
  service: service.slug,
  name: service.name,
  url: `https://canishield.app/${service.slug}`,
  reportUrl: null,
  deposit: null,
  outcomes: { total: 0, trouble: 0, latest: null },
  withdrawal: null,
});

const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as Response;

/** Every request stays pending until the test answers it. */
let pending: Record<string, (response: Response) => void>;

const answer = async (path: string, response: Response) => {
  await waitFor(() => expect(pending[path]).toBeDefined());
  await act(async () => pending[path](response));
};

const LIST = "/api/canishield/services";
const card = (name: string) => screen.queryByText(`Before you send shielded ZEC to ${name}`);
const skeleton = (container: HTMLElement) => container.querySelector(".animate-pulse");

beforeEach(() => {
  pending = {};
  global.fetch = jest.fn((url: string) => new Promise<Response>((resolve) => (pending[url] = resolve))) as unknown as typeof fetch;
});

/** Opens the tool with Binance's record on screen. */
async function openWithBinance() {
  const view = render(<DepositCheck />);
  await answer(LIST, json({ services: SERVICES }));
  await answer(`${LIST}/binance`, json(record(SERVICES[0])));
  expect(card("Binance")).toBeInTheDocument();
  return view;
}

const choose = (slug: string) => fireEvent.change(screen.getByLabelText("Exchange or swap"), { target: { value: slug } });

describe("DepositCheck", () => {
  it("takes the previous exchange's record down while the next one loads", async () => {
    const { container } = await openWithBinance();

    choose("stealthex");
    expect(card("Binance")).not.toBeInTheDocument();
    expect(skeleton(container)).toBeInTheDocument();

    await answer(`${LIST}/stealthex`, json(record(SERVICES[1])));
    expect(card("StealthEX")).toBeInTheDocument();
    expect(skeleton(container)).not.toBeInTheDocument();
  });

  it("does not leave the previous record under an exchange that failed to load", async () => {
    const { container } = await openWithBinance();

    choose("stealthex");
    await answer(`${LIST}/stealthex`, json({ error: "Could not reach Can I Shield." }, 502));

    expect(screen.getByText("Could not reach Can I Shield.")).toBeInTheDocument();
    expect(card("Binance")).not.toBeInTheDocument();
    expect(skeleton(container)).not.toBeInTheDocument();
  });

  it("clears the error when another exchange is chosen", async () => {
    await openWithBinance();
    choose("stealthex");
    await answer(`${LIST}/stealthex`, json({ error: "Could not reach Can I Shield." }, 502));

    choose("binance");
    expect(screen.queryByText("Could not reach Can I Shield.")).not.toBeInTheDocument();
  });

  it("stops the loading placeholder when the list of exchanges fails", async () => {
    const { container } = render(<DepositCheck />);
    expect(skeleton(container)).toBeInTheDocument();

    await answer(LIST, json({ error: "Could not reach Can I Shield." }, 502));

    expect(screen.getByText("Could not reach Can I Shield.")).toBeInTheDocument();
    expect(skeleton(container)).not.toBeInTheDocument();
  });
});
