"use client";

import "leaflet/dist/leaflet.css";
import Head from "next/head";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DetailPanel } from "./components/detail-panel";
import { StoreListItem } from "./components/store-list-item";
import { BRAND_COLORS, getBrandColor, parseStores } from "./helpers";
import { makePinSVG } from "./makePinSVG";
import "./style.css";

interface RawLocaion {
  address: string;
  coordinates: { latitude: number; longitude: number };
}

export type RawData = Record<
  string,
  Record<string, Record<string, RawLocaion[]>>
>;

export interface StoreEntry {
  id: string;
  brand: string;
  brandAlias: string;
  state: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  country: string;
}

export default function SPEDNMap() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any>(null);
  const layerRef = useRef<any>(null);

  const [allStores, setAllStores] = useState<StoreEntry[]>([]);
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  // Don't contact CARTO (third-party map tiles) until the user opts in.
  const [mapEnabled, setMapEnabled] = useState(false);
  const cartoKey = process.env.NEXT_PUBLIC_CARTO_MAP_API_KEY?.trim();

  //   load data
  useEffect(() => {
    fetch("/spedn/locations.json")
      .then((r) => r.json())
      .then((raw: RawData) => {
        setAllStores(parseStores(raw));

        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // filter list
  const filteredStores = useMemo(() => {
    const q = search.toLowerCase().trim();

    return allStores.filter((s) => {
      if (brandFilter && s.brand !== brandFilter) {
        return false;
      }
      if (!q) {
        return true;
      }

      return (
        s.brand.toLowerCase().includes(q) ||
        s.brandAlias.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q)
      );
    });
  }, [allStores, search, brandFilter]);

  const selectedStore = useMemo(
    () => filteredStores.find((s) => s.id === selectedId) ?? null,
    [filteredStores, selectedId],
  );

  const brands = useMemo(
    () => [...new Set(allStores.map((s) => s.brand))].sort(),
    [allStores],
  );

  // Initialize either base map only when the reader opens the map.
  useEffect(() => {
    if (!mapEnabled) return;
    if (!mapContainerRef.current || mapRef.current) return;
    const controller = new AbortController();

    import("leaflet").then((L) => {
      const container = mapContainerRef.current;
      if (controller.signal.aborted || !container || mapRef.current) return;

      const map = L.map(container, {
        center: [37.5, -96],
        zoom: 4,
        maxZoom: cartoKey ? 19 : 9,
        zoomControl: true,
        attributionControl: true,
      });

      if (cartoKey) {
        const tiles = "https://{s}.basemaps.cartocdn.com/rastertiles";
        const query = `?key=${encodeURIComponent(cartoKey)}`;
        const options = { maxZoom: 19, subdomains: "abcd" };
        L.tileLayer(`${tiles}/voyager_nolabels/{z}/{x}/{y}{r}.png${query}`, {
          ...options,
          opacity: 0.7,
          attribution: '© <a href="https://carto.com">CARTO</a> · © <a href="https://openstreetmap.org">OSM</a>',
        }).addTo(map);
        L.tileLayer(`${tiles}/voyager_only_labels/{z}/{x}/{y}{r}.png${query}`, {
          ...options,
          opacity: 0.6,
        }).addTo(map);
      } else {
        fetch("/map-data/merchant-land.geojson", { signal: controller.signal })
          .then((response) => response.ok ? response.json() : null)
          .then((land) => {
            if (!controller.signal.aborted && land?.type === "FeatureCollection") {
              L.geoJSON(land, {
                interactive: false,
                attribution: 'Made with <a href="https://www.naturalearthdata.com/">Natural Earth</a>',
                style: { color: "#94a3b8", fillColor: "#cbd5e1", fillOpacity: 0.8, weight: 1 },
              }).addTo(map);
            }
          })
          .catch(() => {});
      }
      L.control.zoom({ position: "bottomright" }).addTo(map);

      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setMapReady(true);
    });

    return () => {
      controller.abort();
      if (mapRef.current) {
        mapRef.current?.remove();
        mapRef.current = null;
        layerRef.current = null;
      }
    };
  }, [cartoKey, mapEnabled]);

  // Sync markers wiht filtered stores
  const handleSelectedStore = useCallback((id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
  }, []);

  useEffect(() => {
    if (!mapReady || !layerRef.current) {
      return;
    }

    import("leaflet").then((L) => {
      layerRef.current.clearLayers();
      markersRef.current = [];

      filteredStores.forEach((store) => {
        const icon = L.divIcon({
          className: "",
          iconSize: [22, 28],
          iconAnchor: [11, 28],
          html: makePinSVG(getBrandColor(store.brand)),
        });

        const marker = L.marker([store.lat, store.lng], { icon });
        marker.on("click", () => handleSelectedStore(store.id));

        marker.bindTooltip(
          `<div class="spedn-tooltip">
            <div style="font-size:12px;font-weight:500">${store.brand}</div>
            <div style="font-size:11px;opacity:0.9;margin-top:2px">${store.city}, ${store.state}</div>
           </div>`,
          { direction: "top", offset: [0, -16] },
        );

        layerRef.current.addLayer(marker);
        markersRef.current.push({ id: store.id, marker });
      });
    });
  }, [filteredStores, mapReady, handleSelectedStore]);

  //   Jump to selected store
  useEffect(() => {
    if (!mapReady || !mapRef.current || !selectedStore) {
      return;
    }

    mapRef.current.flyTo([selectedStore.lat, selectedStore.lng], cartoKey ? 14 : 7, {
      duration: 0.9,
      easeLinearity: 0.35,
    });
  }, [cartoKey, mapReady, selectedStore]);

  // Scroll active list item into view
  useEffect(() => {
    if (!selectedId) return;
    document
      .getElementById(`si-${selectedId}`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  const clearFilters = useCallback(() => {
    setSearch("");
    setBrandFilter("");
    setSelectedId(null);
    if (mapRef.current) mapRef.current.flyTo([32, -90], 4, { duration: 0.8 });
  }, []);

  return (
    <>
      <Head>
        <title>SPEDN Store Locator - ZecHub</title>
        <meta
          name="description"
          content="Find stores where you can pay with Zcash using the Flexa/SPEDN netword"
        />
      </Head>

      <div className="spedn-root">
        {/* Header */}
        <header
          className="spedn-header"
          style={{
            padding: "28px 28px 20px",
            borderBottom: "0.5px solid var(--spedn-border-tertiary)",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              background: "var(--spedn-background-success)",
              color: "var(--spedn-text-success)",
              border: "0.5px solid var(--spedn-border-success)",
              borderRadius: 20,
              padding: "3px 0",
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.05em",
              marginBottom: 12,
            }}
          >
            <span
              style={{
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: "#1D9E75",
              }}
            />
            FLEXA STORE LOCATOR
          </div>
          <h1
            style={{
              fontSize: "clamp(20px, 3.5vw, 30px)",
              fontWeight: 700,
              letterSpacing: "-0.025em",
              margin: "0 0 6px",
              lineHeight: 1.15,
              color: "var(--spedn-text-primary)",
            }}
          >
            Pay with ZEC in-store
          </h1>
          <p
            style={{
              fontSize: 14,
              color: "var(--spedn-text-faint)",
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            {allStores.length} locations across{" "}
            {[...new Set(allStores.map((s) => s.country))].join(", ")} accepting
            ZEC via Flexa and more at{" "}
            <span className="zec-map">
              <a href="https://zecmap.com" target="_blank">
                Zec Map
              </a>
            </span>
          </p>
        </header>

        {/* Main */}
        <main className="spedn-main">
          {/* Sidebar */}
          <aside
            className="spedn-sidebar"
            style={{
              borderRight: "0.5px solid var(--spedn-border-tertiary)",
              background: "var(--spedn-background-primary)",
            }}
          >
            {/* Search */}
            <div
              style={{
                padding: "0 12px",
                borderBottom: "0.5px solid var(--spedn-border-tertiary)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                flexShrink: 0,
              }}
            >
              <div className="spedn-input" style={{ position: "relative" }}>
                <span
                  style={{
                    position: "absolute",
                    left: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    fontSize: 14,
                    color: "var(--spedn-text-tertiary)",
                    pointerEvents: "none",
                  }}
                >
                  🔍
                </span>
                <input
                  type="text"
                  placeholder="Search brand, city, state..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);

                    setSelectedId(null);
                  }}
                  aria-label="Search stores"
                  style={{
                    width: "100%",
                    padding: "7px 10px 7px 32px",
                    fontSize: 13,
                    borderRadius: "var(--border-radius-md)",
                    border: "0.5px solid var(--spedn-border-secondary)",
                  }}
                />
              </div>

              {/* Band Filter */}
              <select
                value={brandFilter}
                onChange={(e) => {
                  setBrandFilter(e.target.value);
                  setSelectedId(null);
                }}
                aria-label="filter by brand"
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  fontSize: 13,
                  border: "0.5px solid var(--spedn-border-secondary)",
                  background: "var(--spedn-bg-secondary)",
                  color: "var(--spedn-text-secondary)",
                  cursor: "pointer",
                }}
              >
                <option value="">--- Select brand --- </option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Count */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "24px 14px",
                fontSize: 11,
                color: "var(--spedn-text-primary)",
                borderBottom: "0.5px solid var(--spedn-border-tertiary)",
              }}
            >
              {filteredStores.length} location
              {filteredStores.length !== 1 ? "s" : ""}{" "}
              {brandFilter || search ? "matching" : ""}
              {(search || brandFilter) && (
                <button
                  onClick={clearFilters}
                  style={{
                    fontSize: 11,
                    color: "var(--spedn-text-primary)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            {/* Store list */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "scroll",
              }}
              role="list"
            >
              {loading ? (
                <div
                  style={{
                    padding: 24,
                    textAlign: "center",
                    fontSize: 13,
                    color: "var(--spedn-text-secondary)",
                  }}
                >
                  {" "}
                  Loading stores...
                </div>
              ) : filteredStores.length === 0 ? (
                <div
                  style={{
                    padding: 32,
                    textAlign: "center",
                    fontSize: 13,
                    color: "var(--spedn-text-secondary)",
                  }}
                >
                  No stores match your search
                </div>
              ) : (
                filteredStores.map((s) => (
                  <StoreListItem
                    key={s.id}
                    isActive={s.id === selectedId}
                    onClick={() => handleSelectedStore(s.id)}
                    store={s}
                  />
                ))
              )}
            </div>

            {/* Legend */}
            <div
              style={{
                padding: "10px 14px",
                borderTop: "0.5px solid var(--spedn-border-tertiary)",
                display: "flex",
                gap: 12,
                flexDirection: "row",
                margin: "12px 0",
                flexWrap: "wrap",
                flexShrink: 0,
              }}
            >
              {Object.entries(BRAND_COLORS)
                .slice(0, 6)
                .map(([brand, color]) => (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: 10,
                      color: "var(--spedn-text-secondary)",
                    }}
                    key={brand}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: color,
                        flexShrink: 0,
                      }}
                    />
                    {brand}
                  </div>
                ))}
            </div>
          </aside>

          {/* Map */}
          <div
            id="map-container"
            className="spedn-map"
            style={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "relative",
                inset: 0,
                width: "100%",
                height: "100%",
              }}
            >
              {loading && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 10,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "var(--spedn-background-secondary)",
                    fontSize: 13,
                    color: "var(--spedn-text-secondary) ",
                  }}
                >
                  Loading map...
                </div>
              )}

              {!mapEnabled && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 11,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                    padding: 24,
                    textAlign: "center",
                    background: "var(--spedn-background-secondary)",
                  }}
                >
                  <p
                    style={{
                      fontSize: 14,
                      fontWeight: 600,
                      margin: 0,
                      color: "var(--spedn-text-primary)",
                    }}
                  >
                    Interactive store map
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      margin: 0,
                      maxWidth: "40ch",
                      color: "var(--spedn-text-secondary)",
                    }}
                  >
                    {cartoKey
                      ? "Loads map tiles from a third party (CARTO). Click to load."
                      : "Shows a local map overview. Select a store to see its street address."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setMapEnabled(true)}
                    style={{
                      cursor: "pointer",
                      padding: "8px 18px",
                      borderRadius: 20,
                      border: "0.5px solid var(--spedn-border-success)",
                      background: "var(--spedn-background-success)",
                      color: "var(--spedn-text-success)",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    Load interactive map
                  </button>
                </div>
              )}

              <div
                ref={mapContainerRef}
                style={{
                  width: "100%",
                  height: "100%",
                  position: "absolute",
                  inset: 0,
                }}
              />

              <DetailPanel
                store={selectedStore}
                onClose={() => setSelectedId(null)}
              />
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
