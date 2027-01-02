import html2canvas from "html2canvas";
import { useRef } from "react";

export const PoolsType = {
  default: "default",
  sprout: "sprout",
  sap: "sapling",
  ord: "orchard",
};

const MODERN_COLOR = /\b(?:lab|lch|oklab|oklch|color)\([^()]*\)/g;

// The CSS properties html2canvas reads colors from.
const COLOR_PROPERTIES = [
  "color",
  "background-color",
  "background-image",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "box-shadow",
  "text-shadow",
  "text-decoration-color",
  "-webkit-text-stroke-color",
];

/// Replaces lab(), oklab() and similar colors with the rgba() value the browser paints
const convertModernColors = (elements: Element[]) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return;

  const converted = new Map<string, string>();
  const toRgba = (color: string) => {
    let rgba = converted.get(color);
    if (!rgba) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      rgba = `rgba(${r}, ${g}, ${b}, ${a / 255})`;
      converted.set(color, rgba);
    }
    return rgba;
  };

  for (const element of elements) {
    const computed = element.ownerDocument.defaultView?.getComputedStyle(element);
    if (!computed) continue;
    for (const property of COLOR_PROPERTIES) {
      const value = computed.getPropertyValue(property);
      const rgbaValue = value.replace(MODERN_COLOR, toRgba);
      if (rgbaValue !== value) {
        (element as HTMLElement).style.setProperty(property, rgbaValue, "important");
      }
    }
  }
};

/// This hook is used to handle the export of the dashboard chart
const useExportDashboardAsPNG = () => {
  const divChartRef = useRef<HTMLDivElement>(null);

  const handleSaveToPng = async (label: string) => {
    if (!divChartRef.current) {
      console.warn("Export failed: No chart container ref found");
      alert("Could not find chart to export. Try switching tabs and try again.");
      return;
    }

    // Small delay ensures Recharts SVG + custom components (Privacy Set, Halving Meter, etc.) are fully painted
    await new Promise((resolve) => setTimeout(resolve, 350));

    const isDark = document.documentElement.classList.contains("dark");

    try {
      console.log(`Exporting ${label} chart...`);

      const canvas = await html2canvas(divChartRef.current, {
        scale: 3,                    // High-resolution PNG
        useCORS: true,
        allowTaint: true,
        backgroundColor: isDark ? "#0f172a" : "#ffffff",
        width: divChartRef.current.offsetWidth,
        height: divChartRef.current.offsetHeight,
        logging: false,

        // html2canvas can't parse Tailwind v4's lab()/oklab() colors. Rewrite only
        // those, so legend swatches and other colored elements keep their color.
        onclone: (clonedDoc, clonedChart) => {
          convertModernColors([
            clonedDoc.documentElement,
            clonedDoc.body,
            clonedChart,
            ...clonedChart.querySelectorAll("*"),
          ]);
        },
      });

      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `${label.replace(/\s+/g, "-")}-zechub-chart.png`;
      link.click();

      console.log(`✅ ${label} chart exported successfully`);
    } catch (err) {
      console.error("Error saving chart:", err);
      alert("Export failed. Check console (F12) for details.");
    }
  };

  return { divChartRef, handleSaveToPng };
};

export default useExportDashboardAsPNG;