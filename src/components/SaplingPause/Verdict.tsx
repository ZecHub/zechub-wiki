import type { ReactNode } from "react";
import { CircleCheck, OctagonAlert, Search } from "lucide-react";
import type { Tone } from "@/lib/saplingPause/answers";
import { strong, text, TONE } from "./styles";

const ICON = { act: OctagonAlert, look: Search, fine: CircleCheck };

export default function Verdict({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  const Icon = ICON[tone];
  return (
    <div className="flex gap-3">
      <Icon aria-hidden="true" className={`mt-0.5 size-6 shrink-0 ${TONE[tone]}`} />
      <div className="min-w-0">
        <p className={`text-balance text-xl font-semibold leading-snug ${strong}`}>{title}</p>
        <p className={`mt-1.5 max-w-[68ch] leading-relaxed ${text}`}>{children}</p>
      </div>
    </div>
  );
}
