import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import NodeSupportCheck from "../NodeSupportCheck";

const tip = { height: 3_714_524, time: 1_798_216_253 };
const originalFetch = global.fetch;

const ANSWERS: Record<string, object> = {
  "software=zebra": { software: "zebra", version: "8.0.1", newest: "8.0.1", lastHeight: 3_777_123, tip },
  "software=zakura": { software: "zakura", version: "1.11.0", newest: "1.11.0", lastHeight: 3_752_904, tip },
  "software=zakura&version=1.10.2": { software: "zakura", version: "1.10.2", newest: "1.11.0", lastHeight: 3_728_739, tip },
  "software=zebra&version=7.3.0": { software: "zebra", version: "7.3.0", newest: "8.0.1", lastHeight: 3_676_768, tip },
  "software=zakura&version=1.11.1": { software: "zakura", version: "1.11.1", newest: "1.11.0", lastHeight: 3_752_904, tip },
  "software=zebra&version=8.0.0": { software: "zebra", version: "8.0.0", newest: null, lastHeight: 3_777_123, tip },
  "software=zebra&version=6.4.2": { software: "zebra", version: "6.4.2", newest: "8.0.1", lastHeight: null, tip },
};

beforeEach(() => {
  global.fetch = jest.fn(async (input) => {
    const answer = ANSWERS[String(input).split("?")[1]];
    return { ok: Boolean(answer), json: async () => answer ?? { error: "There is no such release." } };
  }) as jest.Mock;
});
afterEach(() => {
  global.fetch = originalFetch;
});

async function check(software: string, version: string) {
  render(<NodeSupportCheck />);
  fireEvent.change(screen.getByLabelText("Your node"), { target: { value: software } });
  fireEvent.change(screen.getByLabelText("Its version"), { target: { value: version } });
  fireEvent.click(screen.getByRole("button", { name: "Check this release" }));
}

describe("NodeSupportCheck", () => {
  it("shows when the newest releases stop without any input", async () => {
    render(<NodeSupportCheck />);

    await waitFor(() => expect(screen.getByTestId("newest-zebra")).toHaveTextContent("Zebra 8.0.1"));
    expect(screen.getByTestId("newest-zebra")).toHaveTextContent("Stops in about 18 days");
    expect(screen.getByTestId("newest-zebra")).toHaveTextContent("3,777,123");
    expect(screen.getByTestId("newest-zebra")).toHaveTextContent("This is the newest release.");
    await waitFor(() => expect(screen.getByTestId("newest-zakura")).toHaveTextContent("Stops in about 11 days"));
  });

  it("points an old release that still runs to the newest one", async () => {
    await check("zakura", "1.10.2");

    const result = await screen.findByTestId("node-result");
    expect(result).toHaveTextContent("Stops in about 4 days");
    expect(result).toHaveTextContent("The newest Zakura release is 1.11.0.");
  });

  it("says that a release no longer runs, and why", async () => {
    await check("zebra", "7.3.0");
    expect(await screen.findByTestId("node-result")).toHaveTextContent("No longer runs");
    expect(screen.getByTestId("node-result")).toHaveTextContent("Its last block was 3,676,768");

    fireEvent.change(screen.getByLabelText("Its version"), { target: { value: "6.4.2" } });
    fireEvent.click(screen.getByRole("button", { name: "Check this release" }));
    await waitFor(() => expect(screen.getByTestId("node-result")).toHaveTextContent("Can't follow mainnet"));
    expect(screen.getByTestId("node-result")).toHaveTextContent("can't go past block 3,543,404. NU7 began with the next one, on 6 November 2026.");
  });

  it("doesn't call an older release the newest when it checks a higher number", async () => {
    await check("zakura", "1.11.1");
    expect(await screen.findByTestId("node-result")).toHaveTextContent("This is newer than 1.11.0, which GitHub marks as the latest full release.");
  });

  it("links to all releases when the newest one isn't known", async () => {
    await check("zebra", "8.0.0");
    await screen.findByTestId("node-result");
    expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/ZcashFoundation/zebra/releases");
  });

  it("shows an error, not a broken page, when an answer is cut off", async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => JSON.parse('{"software":') })) as jest.Mock;
    await check("zebra", "8.0.1");
    for (const alert of await screen.findAllByRole("alert")) expect(alert).toHaveTextContent("Could not check this release.");
    expect(screen.queryByTestId("node-result")).toBeNull();
  });

  it("shows the error of the lookup", async () => {
    await check("zebra", "9.9.9");
    expect(await screen.findByRole("alert")).toHaveTextContent("There is no such release.");
  });
});
