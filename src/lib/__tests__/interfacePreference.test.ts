import {
  readInterfaceCookieValue,
  resolveInterfacePreference,
  saveInterfacePreference,
  writeInterfaceCookie,
} from "@/lib/interfacePreference";
import { INTERFACE_KEY } from "@/lib/interfaces";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

function clearCookie() {
  document.cookie = `${INTERFACE_KEY}=; max-age=0; path=/`;
}

describe("interface preference", () => {
  beforeEach(() => {
    clearCookie();
    localStorage.clear();
  });

  it("reads a valid interface cookie and ignores invalid values", () => {
    expect(readInterfaceCookieValue(`${INTERFACE_KEY}=reader`)).toBe("reader");
    expect(readInterfaceCookieValue(`other=1; ${INTERFACE_KEY}=desktop`)).toBe("desktop");
    expect(readInterfaceCookieValue(`${INTERFACE_KEY}=nope`)).toBeNull();
    expect(readInterfaceCookieValue(`${INTERFACE_KEY}=<script>`)).toBeNull();
    expect(readInterfaceCookieValue(`${INTERFACE_KEY}=%E0%A4%A`)).toBeNull();
    expect(readInterfaceCookieValue(`${INTERFACE_KEY}=${"a".repeat(65)}`)).toBeNull();
    expect(readInterfaceCookieValue("")).toBeNull();
    expect(readInterfaceCookieValue(null)).toBeNull();
  });

  it("writes the interface cookie", () => {
    writeInterfaceCookie("desktop");
    expect(document.cookie).toContain(`${INTERFACE_KEY}=desktop`);
    writeInterfaceCookie("bogus");
    expect(document.cookie).toContain(`${INTERFACE_KEY}=desktop`);
  });

  it("writes localStorage and the cookie together", () => {
    saveInterfacePreference("reader");
    expect(localStorage.getItem(INTERFACE_KEY)).toBe("reader");
    expect(readInterfaceCookieValue(document.cookie)).toBe("reader");
  });

  it("prefers a valid cookie over localStorage", () => {
    const storage = memoryStorage({ [INTERFACE_KEY]: "reader" });
    expect(resolveInterfacePreference(`${INTERFACE_KEY}=desktop`, storage)).toBe("desktop");
  });

  it("migrates localStorage when no cookie exists", () => {
    const storage = memoryStorage({ [INTERFACE_KEY]: "text" });
    expect(resolveInterfacePreference("", storage)).toBe("text");
  });

  it("falls back to Classic for missing or invalid values", () => {
    expect(resolveInterfacePreference("", memoryStorage())).toBe("classic");
    expect(resolveInterfacePreference(`${INTERFACE_KEY}=nope`, memoryStorage())).toBe("classic");
    expect(resolveInterfacePreference("", memoryStorage({ [INTERFACE_KEY]: "nope" }))).toBe("classic");
  });
});
