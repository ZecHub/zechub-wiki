import { act, fireEvent, render, screen } from "@testing-library/react";
import { ZcashInfrastructureVisualizer } from "../index";

function createAudioContextMock(initialState: AudioContextState = "running") {
  let state = initialState;
  const oscillator = {
    connect: jest.fn(),
    frequency: { value: 0 },
    type: "sine",
    start: jest.fn(),
    stop: jest.fn(),
  };
  const gain = {
    connect: jest.fn(),
    gain: {
      setValueAtTime: jest.fn(),
      exponentialRampToValueAtTime: jest.fn(),
    },
  };
  const context = {
    get state() {
      return state;
    },
    currentTime: 0,
    destination: {},
    createOscillator: jest.fn(() => oscillator),
    createGain: jest.fn(() => gain),
    resume: jest.fn(async () => {
      state = "running";
    }),
    close: jest.fn(async () => {
      state = "closed";
    }),
  } as unknown as AudioContext;

  return { context, oscillator };
}

function setAudioContextConstructor(value: unknown) {
  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    writable: true,
    value,
  });
}

afterEach(() => {
  delete (window as Window & { webkitAudioContext?: typeof AudioContext })
    .webkitAudioContext;
  setAudioContextConstructor(undefined);
});

it("creates one supported audio context and closes it on unmount", () => {
  const { context } = createAudioContextMock();
  const AudioContextConstructor = jest.fn(() => context);
  setAudioContextConstructor(AudioContextConstructor);

  const view = render(<ZcashInfrastructureVisualizer />);
  expect(AudioContextConstructor).toHaveBeenCalledTimes(1);

  view.unmount();
  expect(context.close).toHaveBeenCalledTimes(1);
});

it("uses the prefixed audio context when the standard API is unavailable", () => {
  const { context } = createAudioContextMock();
  const AudioContextConstructor = jest.fn(() => context);
  setAudioContextConstructor(undefined);
  Object.defineProperty(window, "webkitAudioContext", {
    configurable: true,
    value: AudioContextConstructor,
  });

  const view = render(<ZcashInfrastructureVisualizer />);
  expect(AudioContextConstructor).toHaveBeenCalledTimes(1);

  view.unmount();
  expect(context.close).toHaveBeenCalledTimes(1);
});

it("keeps controls working and does not play sound when audio is unavailable", () => {
  setAudioContextConstructor(undefined);
  Object.defineProperty(window, "webkitAudioContext", {
    configurable: true,
    value: undefined,
  });
  render(<ZcashInfrastructureVisualizer />);

  expect(() => fireEvent.click(screen.getByRole("button", { name: "Next step" }))).not.toThrow();
  expect(screen.getByText(/^2 \/ \d+$/)).toBeInTheDocument();
});

it("skips playback on a closed context and resumes a suspended context on interaction", async () => {
  const closed = createAudioContextMock("closed");
  setAudioContextConstructor(jest.fn(() => closed.context));
  const closedView = render(<ZcashInfrastructureVisualizer />);
  fireEvent.click(screen.getByRole("button", { name: "Next step" }));
  expect(closed.context.createOscillator).not.toHaveBeenCalled();
  closedView.unmount();
  expect(closed.context.close).not.toHaveBeenCalled();

  const suspended = createAudioContextMock("suspended");
  setAudioContextConstructor(jest.fn(() => suspended.context));
  render(<ZcashInfrastructureVisualizer />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
  });
  expect(suspended.context.resume).toHaveBeenCalled();
  expect(suspended.oscillator.start).toHaveBeenCalled();
});
