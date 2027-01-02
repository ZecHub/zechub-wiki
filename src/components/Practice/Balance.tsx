"use client";

import { Archive, Eye, Hourglass, LockKeyhole } from "lucide-react";
import { balance, type World } from "@/lib/practice/wallet";
import { Amount, useTexts } from "./PracticeText";
import { muted } from "./styles";

export default function Balance({ world }: { world: World }) {
  const { copy } = useTexts();
  const has = balance(world);
  const total = has.private + has.public + has.old + has.waiting;
  const rows = [
    { key: "private", Icon: LockKeyhole, zat: has.private },
    { key: "public", Icon: Eye, zat: has.public },
    { key: "old", Icon: Archive, zat: has.old },
    { key: "waiting", Icon: Hourglass, zat: has.waiting },
  ] as const;
  return (
    <div className="@container mt-4">
      <p className="text-3xl font-semibold tracking-tight text-slate-950 @min-[17rem]:text-4xl dark:text-white">
        <Amount zat={total} />
      </p>
      {total === 0 ? (
        <p className={`mt-2 ${muted}`}>{copy.balance.empty}</p>
      ) : (
        <dl className="mt-3">
          {rows
            .filter((row) => row.zat > 0)
            .map(({ key, Icon, zat }) => (
              <div key={key} className="flex items-center gap-2.5 py-1">
                <Icon size={18} aria-hidden="true" className={`shrink-0 ${muted}`} />
                <dt className={muted}>{copy.balance[key]}</dt>
                <dd className="ms-auto font-medium text-slate-950 dark:text-white">
                  <Amount zat={zat} />
                </dd>
              </div>
            ))}
        </dl>
      )}
    </div>
  );
}
