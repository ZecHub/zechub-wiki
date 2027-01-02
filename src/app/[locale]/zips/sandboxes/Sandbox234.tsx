"use client";

import { useState } from "react";
import {
  Assumptions,
  BaselineStrip,
  BodyText,
  ChartCard,
  LineChart,
  Legend,
  PeerReviewNotice,
  SandboxDisclaim,
  SandboxLayout,
  SbCard,
  Slider,
  fmtZec,
  fmtMillions,
  BLOCK_SUBSIDY_ZEC,
  ISSUED_NOW_ZEC,
  MAX_MONEY_ZEC,
  NEXT_HALVING_HEIGHT,
  RESERVE_NOW_ZEC,
  SNAPSHOT_HEIGHT,
  SNAPSHOT_LABEL,
} from "./shared";

const BLOCKS_PER_YEAR = 1_261_440; // 25s blocks since NU7
const HALVING_INTERVAL_BLOCKS = 5_040_000; // ~4 years
const MAX_MONEY = MAX_MONEY_ZEC;
const ISSUED_NOW = ISSUED_NOW_ZEC;
const RESERVE_NOW = RESERVE_NOW_ZEC;
const BLOCKS_TO_NEXT_HALVING = NEXT_HALVING_HEIGHT - SNAPSHOT_HEIGHT;

// Today's halving step-function: the next halving is at NEXT_HALVING_HEIGHT,
// then the subsidy halves every HALVING_INTERVAL_BLOCKS.
function todaySubsidy(blocksFromNow: number): number {
  const halvingsAhead =
    blocksFromNow < BLOCKS_TO_NEXT_HALVING
      ? 0
      : 1 + Math.floor((blocksFromNow - BLOCKS_TO_NEXT_HALVING) / HALVING_INTERVAL_BLOCKS);
  return BLOCK_SUBSIDY_ZEC / Math.pow(2, halvingsAhead);
}

// Summed from halving to halving: 80 samples would average across the steps.
function todaySupply(blocksFromNow: number): number {
  let supply = ISSUED_NOW;
  for (let from = 0, to = BLOCKS_TO_NEXT_HALVING; from < blocksFromNow; from = to, to += HALVING_INTERVAL_BLOCKS) {
    supply += (Math.min(to, blocksFromNow) - from) * todaySubsidy(from);
  }
  return supply;
}

// ZIP 234 smoothed issuance: pick decay constant λ so that the ∫₀^∞ subsidy(h) dh
// approximately equals the remaining money reserve. This matches the ZIP's stated
// goal of "same long-term issuance schedule, no discontinuities."
//
//   subsidy(h) = S₀ · exp(-λ · h)
//   ∫₀^∞ subsidy(h) dh = S₀ / λ  ≈ RESERVE_NOW
//   → λ = S₀ / RESERVE_NOW   (per block)
function smoothedSubsidy(blocksFromNow: number, recycledZec: number): number {
  // Recycling boosts the effective reserve, slowing decay.
  const effectiveReserve = RESERVE_NOW + recycledZec;
  const lambda = BLOCK_SUBSIDY_ZEC / effectiveReserve;
  return BLOCK_SUBSIDY_ZEC * Math.exp(-lambda * blocksFromNow);
}

export default function Sandbox234() {
  const [burnRate, setBurnRate] = useState(20_000); // ZEC/year burned (recycled)
  const [years, setYears] = useState(20);

  // Sample N points over [0, years]
  const N = 80;
  const xsBlocks = Array.from({ length: N }, (_, i) =>
    Math.round((i / (N - 1)) * years * BLOCKS_PER_YEAR)
  );

  const todaySubsidies = xsBlocks.map(todaySubsidy);
  // Cumulative recycled ZEC at time t = burnRate × t  (linearised)
  const smoothedSubsidies = xsBlocks.map((b) => {
    const t = b / BLOCKS_PER_YEAR;
    const recycled = burnRate * t;
    return smoothedSubsidy(b, recycled);
  });

  // Cumulative supply curves: integrate via trapezoidal rule, scaled by blocks/year
  function cumulative(subsidies: number[]): number[] {
    const out: number[] = [];
    let acc = ISSUED_NOW;
    for (let i = 0; i < subsidies.length; i++) {
      if (i === 0) {
        out.push(acc);
        continue;
      }
      const dxBlocks = xsBlocks[i] - xsBlocks[i - 1];
      const avg = (subsidies[i] + subsidies[i - 1]) / 2;
      acc += avg * dxBlocks;
      out.push(Math.min(acc, MAX_MONEY));
    }
    return out;
  }

  const cumToday = xsBlocks.map(todaySupply);
  const cumSmoothed = cumulative(smoothedSubsidies);

  const finalSmoothed = cumSmoothed[cumSmoothed.length - 1];
  const finalToday = cumToday[cumToday.length - 1];
  const diff = finalSmoothed - finalToday;

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-9 pt-7 pb-16">
      <SandboxDisclaim>
        ZIP 234 replaces Bitcoin-style halving cliffs with a smooth exponential decay reaching the same 21M cap. ZIP 234 is hypothetical now: NU7 deployed ZIP 237 instead, which keeps the halvings and reissues burned ZEC on top of them.
      </SandboxDisclaim>

      <PeerReviewNotice>
        The smoothing curve here uses S(h) = S₀·exp(-λ·h) with λ chosen to integrate to the remaining money reserve — a reasonable approximation of the spec's stated "same long-term schedule." If the published ZIP fixes a specific functional form, this should be matched directly. The shape and direction are correct; the absolute numbers are illustrative.
      </PeerReviewNotice>

      <BaselineStrip
        items={[
          { value: "21,000,000", caption: "MAX_MONEY (ZEC)" },
          { value: fmtMillions(ISSUED_NOW), caption: `issued by ${SNAPSHOT_LABEL}` },
          { value: fmtMillions(RESERVE_NOW), caption: "in money reserve" },
          { value: "0.52083333", caption: "ZEC/block (post-NU7)" },
          { value: "25 s", caption: "block target time" },
        ]}
      />

      <SandboxLayout
        left={
          <>
            <SbCard title="What ZIP 234 Changes">
              <BodyText>
                Today the block subsidy{" "}
                <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">halves every 5,040,000 blocks</strong> (~4 years). Each halving is a sharp drop, creating economic & operational discontinuities for miners and wallets.
              </BodyText>
              <BodyText className="mt-2.5">
                ZIP 234 replaces this step-function with a{" "}
                <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">smooth exponential decay</strong>{" "}
                that hits the same 21M cap. It also recycles ZIP 233 burns back into the schedule, slowing the decay by exactly the amount that was removed.
              </BodyText>
            </SbCard>

            <SbCard title="Parameters">
              <Slider
                label="ZIP 233 burn rate (recycled)"
                help="Voluntary ZEC burn rate per year — recycled back into future issuance under ZIP 234"
                value={burnRate}
                onChange={setBurnRate}
                min={0}
                max={100_000}
                step={1000}
                unit="ZEC/yr"
                format={(v) => v.toLocaleString()}
                minLabel="0"
                maxLabel="100k"
              />
              <Slider
                label="Time horizon"
                help="Years from now"
                value={years}
                onChange={setYears}
                min={1}
                max={50}
                step={1}
                unit="yr"
              />
            </SbCard>
          </>
        }
        right={
          <>
            <ChartCard
              caption="Block subsidy over time"
              title="Halvings (today) vs smooth decay (ZIP 234)"
              now={`${smoothedSubsidies[N - 1].toFixed(4)} ZEC/block`}
              delta={{ text: "no cliffs", kind: "good" }}
            >
              <LineChart
                series={[
                  {
                    values: todaySubsidies,
                    color: "stroke-zinc-500 dark:stroke-zinc-400",
                    dashed: true,
                  },
                  {
                    values: smoothedSubsidies,
                    color: "stroke-brand dark:stroke-[#3fa3e0]",
                  },
                ]}
                xLabel={["now", `+${years} yr`]}
                yLabel={(v) => v.toFixed(2)}
              />
              <Legend
                items={[
                  { label: "Today (halvings)", color: "stroke-zinc-500 dark:stroke-zinc-400", dashed: true },
                  { label: "ZIP 234 (smoothed)", color: "stroke-brand dark:stroke-[#3fa3e0]" },
                ]}
              />
            </ChartCard>

            <ChartCard
              caption="Cumulative supply"
              title="Supply curve over horizon"
              now={fmtZec(finalSmoothed, 2)}
              delta={
                Math.abs(diff) < 1000
                  ? { text: "≈ same long-term", kind: "good" }
                  : diff > 0
                    ? { text: `+${fmtZec(diff, 1)} vs today`, kind: "neutral" }
                    : { text: `${fmtZec(diff, 1)} vs today`, kind: "neutral" }
              }
            >
              <LineChart
                series={[
                  {
                    values: cumToday,
                    color: "stroke-zinc-500 dark:stroke-zinc-400",
                    dashed: true,
                  },
                  {
                    values: cumSmoothed,
                    color: "stroke-brand dark:stroke-[#3fa3e0]",
                    fill: "fill-brand/10 dark:fill-[#3fa3e0]/10",
                  },
                ]}
                xLabel={["now", `+${years} yr`]}
                yLabel={(v) => fmtZec(v, 0)}
                domain={{ min: ISSUED_NOW, max: MAX_MONEY }}
              />
              <Legend
                items={[
                  { label: "Today", color: "stroke-zinc-500 dark:stroke-zinc-400", dashed: true },
                  { label: "ZIP 234 + recycled", color: "stroke-brand dark:stroke-[#3fa3e0]" },
                ]}
              />
            </ChartCard>

            <Assumptions
              items={[
                <>
                  <strong>Today's curve:</strong> the post-NU7 subsidy of 0.52083333 ZEC/block halves at block 6,132,390 (about 2 years after the snapshot) and every 5,040,000 blocks (~4 years) after that. It leaves out ZIP 237 reissuance from the NSM, which starts at block 8,939,664.
                </>,
                <>
                  <strong>ZIP 234 curve:</strong> S(h) = S₀·exp(-λ·h) with λ = S₀ / (reserve + cumulative burn). This integrates to roughly the same total issuance as today's schedule — the spec's stated goal.
                </>,
                <>
                  <strong>Recycling:</strong> ZIP 233 burns at rate <em>b</em> ZEC/year are added linearly to the effective reserve, which slows the decay (more left to issue).
                </>,
                <>
                  <strong>Block time:</strong> 25 s since NU7 = 1,261,440 blocks/year. Block-time variance is ignored.
                </>,
                <>
                  <strong>Hard cap respected:</strong> cumulative supply is clipped at MAX_MONEY (21M ZEC).
                </>,
              ]}
            />
          </>
        }
      />
    </div>
  );
}
