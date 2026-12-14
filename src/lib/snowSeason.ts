// The snow shows from 1 December to 6 January (local time), so it never outstays the holidays.
export function isSnowSeason(date: Date): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}
