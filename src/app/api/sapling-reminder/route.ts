import { getSaplingCopy, leadOf } from "@/components/SaplingPause/text";
import { routing } from "@/i18n/routing";
import { reminder } from "@/lib/saplingPause/reminder";
import { stageOn } from "@/lib/saplingPause/status";

/** The calendar entry of /sapling in the reader's language. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("locale");
  const locale = routing.locales.find((known) => known === asked) ?? routing.defaultLocale;
  const copy = await getSaplingCopy(locale);
  const url = `https://zechub.wiki${locale === routing.defaultLocale ? "" : `/${locale}`}/sapling`;
  return new Response(reminder({ title: copy.status.reminder, text: `${copy.title} ${leadOf(copy, stageOn(new Date()))}`, url }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="sapling.ics"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
