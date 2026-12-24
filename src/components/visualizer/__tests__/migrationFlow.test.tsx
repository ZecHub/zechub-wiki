import { act, fireEvent, render, screen } from "@testing-library/react";
import { MigrationFlow } from "../zcash-pool-visualizer/ironwood/MigrationFlow";

const remaining = () => screen.getByText(/Remaining balance/);
const migrated = () => screen.getByText(/^Migrated/);
const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe("Orchard to Ironwood migration demo", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("runs again when Replay is pressed", () => {
    render(<MigrationFlow />);
    advance(1_100);
    advance(1_100);
    expect(migrated()).toHaveTextContent("Migrated 18 ZEC");

    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(remaining()).toHaveTextContent("Remaining balance 18 ZEC");
    expect(migrated()).toHaveTextContent("Migrated 0 ZEC");

    advance(1_100);
    advance(1_100);
    expect(migrated()).toHaveTextContent("Migrated 18 ZEC");
  });

  it("starts over by itself after the last note arrives", () => {
    render(<MigrationFlow />);
    advance(1_100);
    advance(1_100);
    expect(remaining()).toHaveTextContent("Remaining balance 0 ZEC");

    advance(3_000);
    expect(remaining()).toHaveTextContent("Remaining balance 18 ZEC");
  });

  it("replays the scheduled migration without switching back to the immediate one", () => {
    render(<MigrationFlow />);
    fireEvent.click(screen.getByRole("button", { name: "Scheduled migration" }));
    advance(1_800);
    expect(remaining()).toHaveTextContent("Remaining balance 8 ZEC");

    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(remaining()).toHaveTextContent("Remaining balance 18 ZEC");
    expect(screen.getByRole("button", { name: "Scheduled migration" })).toHaveAttribute("aria-pressed", "true");
  });
});
