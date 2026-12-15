import {
  DEFAULT_INTERFACE,
  INTERFACE_KEY,
  isInterfaceId,
  saveInterface,
} from "./interfaces";

export const INTERFACE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function readInterfaceCookieValue(
  cookieHeader: string | null | undefined,
): string | null {
  if (!cookieHeader) return null;
  const prefix = `${INTERFACE_KEY}=`;
  for (const part of cookieHeader.split(";")) {
    const value = part.trim();
    if (!value.startsWith(prefix)) continue;
    const raw = value.slice(prefix.length);
    if (raw.length > 64) return null;
    try {
      const id = decodeURIComponent(raw);
      return isInterfaceId(id) ? id : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function writeInterfaceCookie(id: string): void {
  if (typeof document === "undefined") return;
  if (!isInterfaceId(id)) return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; secure"
      : "";
  document.cookie = `${INTERFACE_KEY}=${encodeURIComponent(id)}; path=/; max-age=${INTERFACE_COOKIE_MAX_AGE}; samesite=lax${secure}`;
}

export function saveInterfacePreference(id: string): void {
  if (!isInterfaceId(id)) return;
  saveInterface(id);
  writeInterfaceCookie(id);
}

export function resolveInterfacePreference(
  cookieHeader: string | null | undefined,
  storage: Pick<Storage, "getItem"> | null,
): string {
  const fromCookie = readInterfaceCookieValue(cookieHeader);
  if (fromCookie) return fromCookie;
  try {
    const saved = storage?.getItem(INTERFACE_KEY);
    return isInterfaceId(saved) ? saved : DEFAULT_INTERFACE;
  } catch {
    return DEFAULT_INTERFACE;
  }
}
