import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockAddLayer = jest.fn();
const mockClearLayers = jest.fn();
const mockDivIcon = jest.fn((opts: { html: string }) => ({ opts }));
const mockBindTooltip = jest.fn();
const mockMarkerOn = jest.fn();
const mockMarker = jest.fn(() => ({
  on: mockMarkerOn,
  bindTooltip: mockBindTooltip,
}));
const mockMapRemove = jest.fn();
const mockMapFlyTo = jest.fn();
const mockTileAddTo = jest.fn();
const mockAttrAddAttribution = jest.fn(() => ({ addTo: jest.fn() }));
const mockZoomAddTo = jest.fn();

const mockLeaflet = {
  map: jest.fn(() => ({
    remove: mockMapRemove,
    flyTo: mockMapFlyTo,
  })),
  tileLayer: jest.fn(() => ({ addTo: mockTileAddTo })),
  control: {
    attribution: jest.fn(() => ({ addAttribution: mockAttrAddAttribution })),
    zoom: jest.fn(() => ({ addTo: mockZoomAddTo })),
  },
  layerGroup: jest.fn(() => ({
    addTo: jest.fn().mockReturnValue({
      clearLayers: mockClearLayers,
      addLayer: mockAddLayer,
    }),
  })),
  divIcon: mockDivIcon,
  marker: mockMarker,
};

jest.mock("leaflet", () => ({
  __esModule: true,
  default: mockLeaflet,
  ...mockLeaflet,
}));

jest.mock("leaflet/dist/leaflet.css", () => ({}));
jest.mock(
  "@/app/[locale]/zcash-global-ambassadors/map/style.css",
  () => ({}),
);

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ alt, src }: { alt: string; src: string }) => (
    <img alt={alt} src={src} />
  ),
}));

jest.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { pages: { zcashGlobalAmbassadors: {} } } }),
}));

jest.mock("@/app/[locale]/zcash-global-ambassadors/map/Globe", () => ({
  __esModule: true,
  default: () => <div data-testid="ambassador-globe" />,
}));

import GlobalAmbassadorsMap, {
  type AmbassadorProps,
} from "@/app/[locale]/zcash-global-ambassadors/map/GlobalAmbassadorsMap";
import { PinDetails } from "@/app/[locale]/zcash-global-ambassadors/map/pin-details";

describe("Ambassadors map PinDetails", () => {
  it("renders a valid panel background, supports GeoJSON snake_case fields including project_site, and tolerates missing optional fields", () => {
    const ambassador = {
      id: "amb_test",
      name: "Zcash Ghana",
      flag: "🇬🇭",
      description: "Community in Ghana",
      image: "/zcashGhana.jpg",
      twitter: "",
      xHandle: "ZcashGH",
      projectSite: null,
      project_site: "https://zcashghana.example",
      blog: null,
      countryCode: "",
      country_code: "GH",
      region: "africa",
      language: null as unknown as string,
      pinNote: "",
      pin_note: "Geographic centre of Ghana",
      coordsSource: "manual",
      active: true,
      lastUpdate: "2026-06-12",
    } as AmbassadorProps;

    const { container } = render(
      <PinDetails ambassador={ambassador} onClose={jest.fn()} />,
    );

    const panel = container.firstElementChild as HTMLElement;
    expect(panel.getAttribute("style")).toContain(
      "background: var(--panel-bg, #0D1117)",
    );

    const projectLink = screen.getByRole("link", { name: /Project site/i });
    expect(projectLink).toHaveAttribute("href", "https://zcashghana.example");
    expect(
      screen.queryByRole("link", { name: /Follow on X/i }),
    ).not.toBeInTheDocument();

    expect(screen.getByText("MANUAL")).toBeInTheDocument();
    expect(screen.getByText("GH")).toBeInTheDocument();
    expect(screen.getByText("Africa")).toBeInTheDocument();
  });
});

describe("GlobalAmbassadorsMap Leaflet view", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    delete (window as unknown as { L?: unknown }).L;
    jest.clearAllMocks();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        type: "FeatureCollection",
        metadata: {},
        features: [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: [-1.08, 8.03] },
            properties: {
              id: "amb_ghana",
              name: "Zcash Ghana",
              flag: "🇬🇭",
              description: "Community in Ghana",
              image: "/zcashGhana.jpg",
              twitter: "https://x.com/ZcashGH",
              x_handle: "ZcashGH",
              project_site: null,
              blog: null,
              country_code: "GH",
              region: "africa",
              language: null,
              pin_note: "Geographic centre of Ghana",
              coords_source: "manual",
              active: true,
              last_update: "2026-06-12",
            },
          },
        ],
      }),
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("renders markers using the imported Leaflet module without window.L, closes the SVG pin, and omits null language in tooltips", async () => {
    render(<GlobalAmbassadorsMap />);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: /Map view/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /Load interactive map/i }),
    );

    await waitFor(() => {
      expect(mockAddLayer).toHaveBeenCalledTimes(1);
    });

    const iconHtml = mockDivIcon.mock.calls[0][0].html;
    expect(iconHtml).toContain("</svg>");

    const tooltipHtml = mockBindTooltip.mock.calls[0][0] as string;
    expect(tooltipHtml).not.toContain("null");
    expect(tooltipHtml).toContain("Africa");
  });
});
