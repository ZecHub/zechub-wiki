/** @jest-environment node */
import { GET } from "@/app/api/sapling-reminder/route";
import { routing } from "@/i18n/routing";
import { reminder } from "../reminder";

jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

const unfold = (file: string) => file.replace(/\r\n /g, "").split("\r\n");
const entry = { title: "Move old ZEC, now; or \\ later", text: "First line\nsecond line", url: "https://zechub.wiki/sapling" };

describe("the calendar entry", () => {
  it("is a whole day with an alarm at 9 in the morning, wherever the reader is", () => {
    const lines = unfold(reminder(entry));
    expect(lines).toEqual(expect.arrayContaining(["DTSTART;VALUE=DATE:20270109", "DTEND;VALUE=DATE:20270110", "TRIGGER:PT9H"]));
    expect(lines.at(0)).toBe("BEGIN:VCALENDAR");
    expect(lines.slice(-2)).toEqual(["END:VCALENDAR", ""]);
  });

  it("protects the characters that mean something in a calendar file", () => {
    const lines = unfold(reminder(entry));
    expect(lines).toContain("SUMMARY:Move old ZEC\\, now\\; or \\\\ later");
    expect(lines).toContain("DESCRIPTION:First line\\nsecond line\\nhttps://zechub.wiki/sapling");
  });
});

describe("/api/sapling-reminder", () => {
  const ask = (query: string) => GET(new Request(`https://zechub.wiki/api/sapling-reminder${query}`));

  it.each([...routing.locales])("answers in %s, with no line longer than a calendar may read", async (locale) => {
    const file = await (await ask(`?locale=${locale}`)).text();
    for (const line of file.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    const { sapling } = (await import(`../../../../dictionaries/${locale}.json`)).default;
    expect(unfold(file)).toContain(`SUMMARY:${sapling.status.reminder}`);
    expect(unfold(file)).toContain(`URL:https://zechub.wiki${locale === "en" ? "" : `/${locale}`}/sapling`);
    expect(file).not.toMatch(/[{}\uFFFD]/);
  });

  it("answers in English when it doesn't know the language", async () => {
    for (const query of ["", "?locale=xx", "?locale=../de"]) {
      const answer = await ask(query);
      expect(answer.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
      expect(unfold(await answer.text())).toContain("SUMMARY:Move old ZEC out of Sapling");
    }
  });
});
