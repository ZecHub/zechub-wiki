// A visitor can turn the snow off. The choice is kept in this browser only.
const KEY = "zechub-snow";
export const SNOW_EVENT = "zechub:snow";

export function readSnowEnabled(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeSnowEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    // Storage can be blocked; the toggle still works until the page reloads.
  }
  window.dispatchEvent(new Event(SNOW_EVENT));
}
