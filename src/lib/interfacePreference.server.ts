import { cookies } from "next/headers";
import { DEFAULT_INTERFACE, INTERFACE_KEY, isInterfaceId } from "./interfaces";

export async function readInterfacePreference(): Promise<string> {
  const store = await cookies();
  const value = store.get(INTERFACE_KEY)?.value;
  return isInterfaceId(value) ? value : DEFAULT_INTERFACE;
}
