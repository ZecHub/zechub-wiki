import { reminderDay, SAPLING_PAUSE } from "./status";

const compact = (day: string) => day.replaceAll("-", "");
const escapeText = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");

/** RFC 5545 allows 75 bytes in a line. A longer one goes on in the next, after a space. */
function fold(line: string): string {
  const lines = [""];
  let bytes = 0;
  for (const character of line) {
    const size = new TextEncoder().encode(character).length;
    if (bytes + size > 74) {
      lines.push("");
      bytes = 0;
    }
    lines[lines.length - 1] += character;
    bytes += size;
  }
  return lines.join("\r\n ");
}

/** A calendar entry for a whole day, with an alarm at 9 in the morning, wherever the reader is. */
export function reminder({ title, text, url }: { title: string; text: string; url: string }): string {
  const day = reminderDay();
  const next = new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ZecHub//Sapling pause//EN",
    "BEGIN:VEVENT",
    "UID:sapling-pause@zechub.wiki",
    `DTSTAMP:${compact(SAPLING_PAUSE.checked)}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(day)}`,
    `DTEND;VALUE=DATE:${compact(next)}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(`${text}\n${url}`)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(title)}`,
    "TRIGGER:PT9H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
