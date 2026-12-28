// A visitor can turn the sparkles off. The choice is kept in this browser only.
const KEY = "zechub-sparkles";
export const SPARKLES_EVENT = "zechub:sparkles";

export function readSparklesEnabled(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeSparklesEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    // Storage can be blocked; the toggle still works until the page reloads.
  }
  window.dispatchEvent(new Event(SPARKLES_EVENT));
}
