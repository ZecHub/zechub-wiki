import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

/** How much ZEC is still in Sapling, from the file behind the dashboard. ZecHub updates it every day. */
export async function saplingSupply(): Promise<number | null> {
  try {
    const file = await readFile(path.join(process.cwd(), "public/data/zcash/sapling_supply.json"), "utf8");
    const supply: unknown = JSON.parse(file).at(-1).supply;
    return typeof supply === "number" && supply > 0 ? supply : null;
  } catch {
    return null;
  }
}
