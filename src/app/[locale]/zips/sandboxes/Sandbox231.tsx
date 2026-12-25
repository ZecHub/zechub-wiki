"use client";

import { useState } from "react";
import {
  Assumptions,
  BaselineStrip,
  BodyText,
  ChartCard,
  CompareBars,
  SandboxDisclaim,
  SandboxLayout,
  SbCard,
  Slider,
  fmtBytes,
  fmtZats,
} from "./shared";
import { MEMO_CHUNK_BYTES, memoChunks, memoFee } from "@/lib/zip231Memo";

export default function Sandbox231() {
  const [size, setSize] = useState(128); // bytes
  const [adopt, setAdopt] = useState(30); // % of txs
  const [vol, setVol] = useState(8000); // tx/day

  // Today: every output carries 512 B regardless, and an ordinary shielded tx is padded
  // to 2 outputs (ZIP 231, Motivation: 1024 bytes of memo data).
  const todayBytesPerTx = 2 * 512;
  const todayDailyBytes = todayBytesPerTx * vol;

  // ZIP 231: one bundle per tx, padded to an even number of 256 B chunks (minimum 2).
  // A tx with shielded outputs but no memo still carries the 2-chunk minimum.
  const chunks = memoChunks(size);
  const padded = chunks * MEMO_CHUNK_BYTES;
  const noMemoBytes = memoChunks(0) * MEMO_CHUNK_BYTES;
  const z231BytesPerTx = (adopt / 100) * padded + (1 - adopt / 100) * noMemoBytes;
  const z231DailyBytes = z231BytesPerTx * vol;

  const savedBytes = todayDailyBytes - z231DailyBytes;
  const savedPct = todayDailyBytes > 0 ? (savedBytes / todayDailyBytes) * 100 : 0;

  // Memo fee: ZIP 231 "Changes to ZIP 317": the first 2 chunks are free when the tx has
  // shielded outputs; each further chunk adds one logical action (1,000 zats).
  const todayMemoFee = 0;
  const z231MemoFee = memoFee(chunks);

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-9 pt-7 pb-16">
      <SandboxDisclaim>
        This explores ZIP 231 with simplified assumptions. Drag sliders to see how memo size and adoption shape the trade-offs. Real mainnet behaviour will differ; assumptions are listed below each chart.
      </SandboxDisclaim>

      <BaselineStrip
        items={[
          { value: "~8,000", caption: "tx/day (14d avg)" },
          { value: "512 B", caption: "fixed memo per output" },
          { value: "~70%", caption: "tx with no user memo" },
          { value: "1,000 zats", caption: "per logical action (ZIP 317 rev. 2)" },
        ]}
      />

      <SandboxLayout
        left={
          <>
            <SbCard title="What ZIP 231 Changes">
              <BodyText>
                Today every shielded output carries a fixed{" "}
                <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">512-byte encrypted memo</strong>
                , even when empty. This is privacy-preserving (no metadata leak) but wasteful — most txs don't use a memo.
              </BodyText>
              <BodyText className="mt-2.5">
                ZIP 231 introduces{" "}
                <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">memo bundles</strong>: one variable-size bundle per transaction instead of 512&nbsp;B in every output. Any transaction with shielded outputs carries an even number of 256-byte chunks, at least 2 (512&nbsp;B) and at most 64 (16&nbsp;KiB), so one without a memo looks the same as one with a short memo.
              </BodyText>
            </SbCard>

            <SbCard title="Parameters">
              <Slider
                label={<>Average memo size</>}
                help="Average bytes per memo, across all txs that carry one"
                value={size}
                onChange={setSize}
                min={0}
                max={2048}
                step={64}
                unit="B"
                minLabel="0 B"
                maxLabel="2048 B"
              />
              <Slider
                label={<>% of txs carrying a memo</>}
                help="Today ~30% of shielded txs use memos. ZIP 231's lower cost may increase this."
                value={adopt}
                onChange={setAdopt}
                min={0}
                max={100}
                step={5}
                unit="%"
                minLabel="0%"
                maxLabel="100%"
              />
              <Slider
                label={<>Daily TX volume</>}
                help="Held at mainnet 14-day average by default"
                value={vol}
                onChange={setVol}
                min={2000}
                max={50000}
                step={500}
                unit="tx/day"
                minLabel="2k"
                maxLabel="50k"
                format={(v) => v.toLocaleString()}
              />
            </SbCard>
          </>
        }
        right={
          <>
            <ChartCard
              caption="Bandwidth saved per day"
              title="Memo bytes carried (today vs ZIP 231)"
              now={`${fmtBytes(z231DailyBytes)}/day`}
              delta={
                savedPct > 0
                  ? { text: `↓ ${savedPct.toFixed(0)}% saved`, kind: "good" }
                  : savedPct < 0
                    ? { text: `↑ ${(-savedPct).toFixed(0)}% more`, kind: "warn" }
                    : { text: "no change", kind: "neutral" }
              }
            >
              <CompareBars todayValue={todayDailyBytes} newValue={z231DailyBytes} fmt={fmtBytes} newLabel="ZIP 231" />
            </ChartCard>

            <ChartCard
              caption="Cost per memo-bearing TX"
              title="User-borne fee for memo"
              now={fmtZats(z231MemoFee)}
              delta={
                z231MemoFee > 0
                  ? { text: `+${z231MemoFee.toLocaleString()} zats per memo`, kind: "neutral" }
                  : { text: "covered by the 2 free chunks", kind: "good" }
              }
            >
              <CompareBars todayValue={todayMemoFee} newValue={z231MemoFee} fmt={fmtZats} newLabel="ZIP 231" />
            </ChartCard>

            <Assumptions
              items={[
                <>
                  <strong>Chunk padding:</strong> ZIP 231 memo bundles hold an even number of 256 B chunks, minimum 2, so the memo is rounded up to the next even chunk count (ZIP 231, Memo bundle padding). Sizes use the 256 B plaintext chunk; each chunk is 272 B on the wire.
                </>,
                <>
                  <strong>Memo bytes today:</strong> 1,024 B per tx, because an ordinary shielded tx is padded to 2 outputs with a 512 B memo field each (ZIP 231, Motivation).
                </>,
                <>
                  <strong>Fee model:</strong> 1,000 zats per logical action (ZIP 317 revision 2, ZIP 2009; 5,000 before Mainnet block 3,590,000). The first 2 memo chunks are free when the tx has shielded outputs; each further 256 B chunk is +1 logical action (ZIP 231, Changes to ZIP 317).
                </>,
                <>
                  <strong>No-memo baseline:</strong> 70% of mainnet shielded txs carry no user memo (anchored to wallet-side telemetry from major wallets, 14-day window). Under ZIP 231 they still carry the 2-chunk minimum.
                </>,
                <>
                  <strong>Volume held constant:</strong> daily TX count is independent of memo cost. Real-world adoption may shift this; we don't model the feedback loop.
                </>,
                <>
                  <strong>ZEC price held constant:</strong> all "ZEC" figures are denominated in ZEC, not USD.
                </>,
                <>
                  <strong>Privacy claim:</strong> chunk padding is taken as a given from the draft spec; this sandbox does not analyse anonymity-set effects.
                </>,
              ]}
            />
          </>
        }
      />
    </div>
  );
}
