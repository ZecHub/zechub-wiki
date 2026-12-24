"use client";

import type { ReactNode } from "react";
import type { PublicView, VisibleSide } from "@/lib/practice/types";
import { shortAddress } from "@/lib/practice/addresses";
import { Amount, useTexts } from "./PracticeText";
import { muted } from "./styles";

/** What the reader knows about their own payment. It only shows for a moment. */
export interface Under {
  from?: string;
  to?: string;
  message?: string;
}

const POOL_NAMES = { sapling: "Sapling", orchard: "Orchard", ironwood: "Ironwood" } as const;

/** One grid for the whole record, so that every value starts at the same place. */
const rows =
  "grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-sm leading-6 imd:grid-cols-[minmax(4.5rem,auto)_minmax(0,1fr)]";

function Shown({ children }: { children: ReactNode }) {
  return <mark className="practice-shown">{children}</mark>;
}

function Hidden({ text, under }: { text: string; under?: string }) {
  return (
    <span className="practice-hidden min-w-min flex-1" data-under={under}>
      <span>{text}</span>
    </span>
  );
}

function Side({ side, namesPool }: { side: VisibleSide; namesPool: boolean }) {
  const { copy } = useTexts();
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
      {side.kind === "address" ? (
        <Shown>
          <bdi dir="ltr">{shortAddress(side.address)}</bdi>
        </Shown>
      ) : (
        <Hidden text={copy.record.hidden} />
      )}
      {side.kind === "pool" && namesPool && <Shown>{POOL_NAMES[side.pool]}</Shown>}
      <span className="ms-auto">
        <Shown>
          <Amount zat={side.zat} />
        </Shown>
      </span>
    </span>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className={muted}>{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1.5">{children}</dd>
    </div>
  );
}

/** One transaction the way everyone sees it. All of it comes out of publicView. */
export default function PublicRecord({
  view,
  under,
  brief = false,
}: {
  view: PublicView;
  under?: Under;
  /** Only who and how much, for longer lists. */
  brief?: boolean;
}) {
  const { copy } = useTexts();
  const words = copy.record;
  const namesPool = view.details.pools.length > 1;
  const sides = (list: readonly VisibleSide[], secret?: string) =>
    list.length ? (
      list.map((side, i) => <Side key={i} side={side} namesPool={namesPool} />)
    ) : (
      <Hidden text={words.hidden} under={secret} />
    );

  return (
    <dl className={rows}>
      <Row label={words.from}>{sides(view.from, under?.from)}</Row>
      <Row label={words.to}>{sides(view.to, under?.to)}</Row>
      {!brief && (
        <>
          <Row label={words.message}>
            {view.mayHideMessage ? (
              <Hidden text={words.hiddenMessage} under={under?.message} />
            ) : (
              <span>{words.none}</span>
            )}
          </Row>
          <Row label={words.fee}>
            <span className="ms-auto">
              <Shown>
                <Amount zat={view.fee} />
              </Shown>
            </span>
          </Row>
        </>
      )}
    </dl>
  );
}

/** The smaller facts, for readers who want to look closer. */
export function RecordDetails({ view, id }: { view: PublicView; id: string }) {
  const { copy } = useTexts();
  const words = copy.record;
  const { details } = view;
  const facts: [string, string | number | null][] = [
    [words.block, view.minedAt],
    [words.actions, details.actions],
    [words.pools, details.pools.map((pool) => POOL_NAMES[pool]).join(", ") || null],
    [words.version, details.version],
    [words.expires, details.expiryHeight],
    [words.anchor, details.anchorHeight],
  ];
  return (
    <dl id={id} className={`${rows} mt-2.5`}>
      {facts
        .filter(([, value]) => value !== null)
        .map(([label, value]) => (
          <Row key={label} label={label}>
            <bdi dir="ltr" className="text-end tabular-nums rtl:text-start">
              {value}
            </bdi>
          </Row>
        ))}
    </dl>
  );
}
