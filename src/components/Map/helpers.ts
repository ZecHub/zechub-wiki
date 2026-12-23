import { RawData, StoreEntry } from "./SpednMap";

export const BRAND_COLORS: Record<string, string> = {
  BancoAgricola: "#1D9E75",
  "Barnes & Noble": "#185FA5",
  "Baskin-Robbins": "#D4537E",
  "CoCo Bubble Tea": "#BA7517",
  "Famous Footwear": "#D85A30",
  Fresh: "#639922",
  GameStop: "#E24B4A",
  "International Shoppes": "#7F77DD",
  "Kiehl's": "#4A90D9",
  "London Jewelers": "#B8860B",
  "Luxury Beauty Store": "#9B59B6",
  Mikimoto: "#2C3E50",
  Nordstrom: "#185FA5",
  "Nordstrom Rack": "#0C447C",
  Regal: "#7F77DD",
  Sheetz: "#BA7517",
  "The Coffee Bean & Tea Leaf": "#6B3A2A",
  "Ulta Beauty": "#D4537E",
};

const DEFAULT_PIN_COLOR = "#888780";

// The feed uses compact IDs. Use the same labels as the legend for pins,
// search results and the brand picker, including punctuation and casing.
const BRAND_LABELS: Record<string, string> = {
  BancoAgricola: "BancoAgricola",
  BarnesAndNoble: "Barnes & Noble",
  BaskinRobbins: "Baskin-Robbins",
  CoCoBubbleTea: "CoCo Bubble Tea",
  TheCoffeeBean: "The Coffee Bean & Tea Leaf",
  GameStop: "GameStop",
  Kiehls: "Kiehl's",
};

function storeCountry(address: string) {
  const suffix = address.split(",").pop()?.trim().toLowerCase();
  if (suffix === "canada") return "Canada";
  if (suffix === "mexico") return "Mexico";
  if (suffix === "dominican republic") return "Dominican Republic";
  return "United States";
}

export function getBrandColor(brand: string) {
  return BRAND_COLORS[brand] ?? DEFAULT_PIN_COLOR;
}

export function parseStores(raw: RawData): StoreEntry[] {
  const out: StoreEntry[] = [];

  let seq = 0;

  for (const brand in raw) {
    const spaced = brand.replace(/([A-Z])/g, " $1").trim();
    for (const state in raw[brand]) {
      for (const city in raw[brand][state]) {
        for (const loc of raw[brand][state][city]) {
          const addr = loc.address;

          out.push({
            id: `store-${seq++}`,
            brand: BRAND_LABELS[brand] ?? spaced,
            brandAlias: spaced,
            state,
            city,
            address: addr,
            lat: loc.coordinates.latitude,
            lng: loc.coordinates.longitude,
            country: storeCountry(addr),
          });
        }
      }
    }
  }

  return out;
}
