import { TriangleAlert } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { anchorOf } from "@/lib/saplingPause/answers";
import { noticeFor } from "@/lib/saplingPause/status";
import { accent, link, strong, text, TONE } from "./styles";
import { getSaplingCopy } from "./text";

/** Stands above the articles about Sapling and FROST as long as there is something to do. */
export default async function SaplingNotice({ path, locale }: { path: string; locale: string }) {
  const kind = noticeFor(path, new Date());
  if (!kind) return null;
  const { notice } = await getSaplingCopy(locale);
  return (
    <div className={`not-prose mb-8 flex gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-900 ${accent}`}>
      <TriangleAlert aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${TONE.look}`} />
      <p className={`min-w-0 leading-relaxed ${text}`}>
        <span className={strong}>{notice[kind]}</span>{" "}
        <Link href={kind === "frost" ? `/sapling#${anchorOf("multisig")}` : "/sapling"} className={link}>{notice.link}</Link>
      </p>
    </div>
  );
}
