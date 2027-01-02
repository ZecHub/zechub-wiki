// src/lib/parseMarkdown.ts

// "- **Label**: value". French writes a space before the colon and Chinese uses
// the full-width one, so both are accepted.
const FIELD_LINE = /^- \*\*[^*]+\*\*\s*[:：]\s*(.*)/;
const LINKED_TITLE = /^\[(.*?)\]\((.*?)\)/;
// A tagline paragraph written entirely in italics.
const TAGLINE = /^\*([^*].*?)\*$/;
// "> **Site unreachable, checked 16 December 2026.** Details…": the bold lead.
const NOTICE = /^>\s*\*\*(.+?)\*\*/;

// One section per "## " heading. A horizontal rule or an "# " heading ends it.
function splitSections(md: string): string[][] {
  const sections: string[][] = [];
  let current: string[] | null = null;

  for (const line of md.split('\n').map(l => l.trim())) {
    if (line.startsWith('## ')) {
      current = [line];
      sections.push(current);
    } else if (/^(---|___)/.test(line) || line.startsWith('# ')) {
      current = null;
    } else if (line.length > 0) {
      current?.push(line);
    }
  }

  return sections;
}

export function parseProcessorMarkdown(md: string) {
  const items = splitSections(md).map((lines) => {
    // Headings are "## [Name](URL)" or "## Name", sometimes followed by a logo
    // <img> tag that is not part of the name.
    const title = lines[0].slice(3).replace(/<[^>]*>/g, '').trim();
    const linkedTitle = title.match(LINKED_TITLE);
    const name = linkedTitle ? linkedTitle[1] : title;

    // Fields are read by POSITION among the labelled bullets (support type,
    // description, URL), so translated labels still parse. Notices placed
    // between the heading and the bullets do not shift them.
    const fields = lines.flatMap(line => line.match(FIELD_LINE)?.[1].trim() ?? []);

    // A plain heading with no fields is ordinary page prose, not a processor.
    if (!linkedTitle && fields.length === 0) return null;

    const [supportType = '', fieldDescription, urlField = ''] = fields;
    // Some translations have no bullets at all; show their tagline instead.
    const tagline = lines.map(line => line.match(TAGLINE)?.[1]).find(Boolean);
    const notice = lines.map(line => line.match(NOTICE)?.[1].trim()).find(Boolean);
    const logoMatch = lines.join('\n').match(/<img src="(.*?)"/);

    return {
      name,
      supportType,
      description: fieldDescription ?? tagline ?? '',
      url: linkedTitle?.[2] || urlField.match(/\[.*?\]\((.*?)\)/)?.[1] || '',
      logoUrl: logoMatch ? logoMatch[1] : '',
      notice: notice ?? '',
    };
  });

  return items.filter((item) => item !== null);
}
