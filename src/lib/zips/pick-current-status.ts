import type { ZipStatus } from "@/app/[locale]/zips/types";

const STATUS_KEYWORDS: ZipStatus[] = [
  "Final",
  "Active",
  "Proposed",
  "Draft",
  "Reserved",
  "Withdrawn",
  "Obsolete",
];

/**
 * A ZIP with several revisions lists a status for each one, for example
 *   "[Revision 0] Active, [Revision 1] Withdrawn, [Revision 2] Draft"
 * A draft revision does not replace the one in use, so the latest revision
 * that is Active or Final decides. If there is none, the last status does.
 */
export function pickCurrentStatus(cell: string): ZipStatus {
  const found = STATUS_KEYWORDS.map((status) => ({
    status,
    index: cell.lastIndexOf(status),
  }))
    .filter(({ index }) => index >= 0)
    .sort((a, b) => b.index - a.index);

  const inUse = found.find(
    ({ status }) => status === "Active" || status === "Final",
  );
  return (inUse ?? found[0])?.status ?? "Draft";
}
