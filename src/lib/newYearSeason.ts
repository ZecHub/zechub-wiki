// The new year theme runs from 27 December to 6 January (local time), right after the Christmas decorations end.
// A "?season=newyear" address lets anyone preview it outside those dates.
export function isNewYearSeason(date: Date, override?: string | null): boolean {
  if (override === "newyear") return true;
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 11 && day >= 27) || (month === 0 && day <= 6);
}

export function previewOverride(): string | null {
  return new URLSearchParams(window.location.search).get("season");
}
