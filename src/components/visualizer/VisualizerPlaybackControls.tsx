import { Pause, Play, RotateCcw } from "lucide-react";

interface VisualizerPlaybackControlsProps {
  currentStep: number;
  totalSteps: number;

  isPlaying: boolean;

  onPrevious: () => void;
  onNext: () => void;
  onPlay: () => void;
  onPause: () => void;
  onRestart: () => void;
}

export function VisualizerPlaybackControls({
  currentStep,
  totalSteps,
  isPlaying,
  onPrevious,
  onNext,
  onPlay,
  onPause,
  onRestart,
}: VisualizerPlaybackControlsProps) {
  const isFirstStep = currentStep <= 0;
  const isLastStep = currentStep >= totalSteps - 1;

  return (
    <div className="flex items-center justify-between gap-3">
      {/* Restart */}
      <button
        type="button"
        onClick={onRestart}
        aria-label="Restart visualizer"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background/50 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground hover:cursor-pointer"
      >
        <RotateCcw className="h-4 w-4" />
      </button>

      {/* Previous / counter / next. The counter keeps the two buttons apart on
          wide screens and shrinks on small ones, so Next and Play stay in view. */}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={isFirstStep}
          aria-label="Previous step"
          className={`inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background/50 text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40 ${isFirstStep ? "" : "hover:cursor-pointer"}`}
        >
          ‹
        </button>

        <div
          className="min-w-0 max-w-[720px] flex-1 text-center text-sm font-medium tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          {currentStep + 1} / {totalSteps}
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={isLastStep}
          aria-label="Next step"
          className={`inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background/50 text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40 ${isLastStep ? "" : "hover:cursor-pointer"}`}
        >
          ›
        </button>
      </div>

      {/* Play / pause */}
      <button
        type="button"
        onClick={isPlaying ? onPause : onPlay}
        aria-label={isPlaying ? "Pause visualizer" : "Play visualizer"}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-opacity hover:opacity-90 hover:cursor-pointer"
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}
