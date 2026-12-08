import {
  readInterfaceCookieValue,
  resolveInterfacePreference,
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

describe("interface preference", () => {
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

  it("prefers the cookie, migrates localStorage, and falls back to Classic", () => {
    expect(
      resolveInterfacePreference(
        `${INTERFACE_KEY}=desktop`,
        memoryStorage({ [INTERFACE_KEY]: "reader" }),
      ),
    ).toBe("desktop");
    expect(
      resolveInterfacePreference("", memoryStorage({ [INTERFACE_KEY]: "text" })),
    ).toBe("text");
    expect(resolveInterfacePreference("", memoryStorage())).toBe("classic");
    expect(
      resolveInterfacePreference(
        `${INTERFACE_KEY}=nope`,
        memoryStorage({ [INTERFACE_KEY]: "nope" }),
      ),
    ).toBe("classic");
  });
});
