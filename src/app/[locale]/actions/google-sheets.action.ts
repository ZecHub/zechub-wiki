"use server";

import { google } from "googleapis";
import { unstable_cache } from "next/cache";
import * as config from "@/config";
import { parseReponseData } from "@/lib/zips/parseReponseData";
import { transformGrantData } from "@/lib/zips/transformGrantData";
import { Grant } from "@/types/grants";

/**
 * Fetches the raw Zcash Community Grants data from Google Sheets upstream.
 * Throws on a failed request or a response with no rows, so unstable_cache does
 * not save either. A sheet with only a header row is saved as an empty list.
 */
async function fetchZCGrantsDataFromSheets(): Promise<Grant[]> {
  const sheets = google.sheets({
    version: "v4",
    auth: config.GOOGLE_API_KEY,
  });

  const resWithLink = await sheets.spreadsheets.get({
    spreadsheetId: String(config.GOOGLE_ZCG_SPREADSHEET_ID),
    ranges: [String(config.GOOGLE_ZCG_SHEET_RANGE)],
    fields:
      "sheets(data(rowData(values(userEnteredValue,effectiveValue,formattedValue,hyperlink))))",
  });

  const sheetData = resWithLink?.data?.sheets?.[0]?.data?.[0]?.rowData ?? [];

  const result = sheetData.map((row) => {
    return (
      row.values?.map((cell) => {
        const url = cell.hyperlink;

        const text =
          cell.formattedValue ??
          cell.effectiveValue?.stringValue ??
          cell.effectiveValue?.numberValue?.toString() ??
          null;

        if (url && text) {
          return `${text}::${url}`;
        }

        return text;
      }) || []
    );
  }) as string[][];

  const parsedData = parseReponseData(result);
  const transformed = transformGrantData(parsedData);

  return transformed;
}

/**
 * Cached fetch for ZCG Google Sheets data.
 * Revalidates every 3600 seconds (1 hour).
 */
const getCachedZCGrantsData = unstable_cache(
  async () => fetchZCGrantsDataFromSheets(),
  ["zcg-grants-sheets-data"],
  {
    revalidate: 3600,
    tags: ["zcg-grants"],
  }
);

/**
 * Fetches the Zcash Community Grants data
 * from a public Google Sheet using an API key.
 *
 * Cached for 1 hour via unstable_cache. Once a copy is saved:
 * - Calls within the hour, including replays via the Next-Action ID, use the
 *   saved copy instead of the Sheets API quota.
 * - After an hour, a call returns the saved copy and starts a refresh. If the
 *   refresh fails, the copy is kept and the next call tries again.
 *
 * With nothing saved, simultaneous calls each read upstream, and a failed read
 * returns undefined.
 */
export async function getZCGrantsData(): Promise<Grant[] | undefined> {
  try {
    return await getCachedZCGrantsData();
  } catch (err) {
    console.error("Failed to fetch Google Sheets data:", err);
    return undefined;
  }
}
