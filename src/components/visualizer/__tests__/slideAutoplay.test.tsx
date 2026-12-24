import { act, fireEvent, render, screen } from "@testing-library/react";
import { CoinholderGrantsVisualizer } from "../coinholder-grants";
import { ContributionVisualizer } from "../contribution-visualizer";
import { OpenSourceReposVisualizer } from "../open-source-repos";
import { PayWithZcashVisualizer } from "../pay-with-zcash";
import { ZcashCommunityGrantsVisualizer } from "../zcash-community-grants";
import { ZkavClubVisualizer } from "../zkav-club";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const position = () => Number(screen.getByText(/^\d+ \/ \d+$/).textContent?.split(" / ")[0]);

/** Plays in ticks, because each slide change starts the next timer from an effect. */
const play = (seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) act(() => jest.advanceTimersByTime(100));
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe.each([
  ["Coinholder Grants", CoinholderGrantsVisualizer],
  ["ZecHub Bounties", ContributionVisualizer],
  ["Open Source Repos", OpenSourceReposVisualizer],
  ["Pay With Zcash", PayWithZcashVisualizer],
  ["Zcash Community Grants", ZcashCommunityGrantsVisualizer],
  ["ZKAV Club", ZkavClubVisualizer],
] as const)("%s slides", (_name, Visualizer) => {
  it("give the next slide its full time after Next is pressed", () => {
    render(<Visualizer autoStart />);
    play(9);
    press("Next step");
    expect(position()).toBe(2);

    play(9);
    expect(position()).toBe(2);
    play(2);
    expect(position()).toBe(3);
  });

  it("start with a full slide after Restart", () => {
    render(<Visualizer autoStart />);
    play(9);
    press("Restart visualizer");
    press("Play visualizer");

    play(9);
    expect(position()).toBe(1);
    play(2);
    expect(position()).toBe(2);
  });
});

it("Pay With Zcash stays on its last slide until the lesson completes", () => {
  const onComplete = jest.fn();
  render(<PayWithZcashVisualizer autoStart onComplete={onComplete} />);
  const total = Number(screen.getByText(/^1 \/ \d+$/).textContent?.split(" / ")[1]);
  for (let slide = 2; slide <= total; slide++) press("Next step");

  play(4);
  expect(onComplete).not.toHaveBeenCalled();
  play(2);
  expect(onComplete).toHaveBeenCalledTimes(1);
  play(10);
  expect(position()).toBe(total);
});
