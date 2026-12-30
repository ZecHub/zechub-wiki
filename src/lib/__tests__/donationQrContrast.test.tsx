import { render } from "@testing-library/react";
import DonationComp from "@/components/Donation/Donation";
import ZcashUAZArt from "@/components/ZcashUAZArt";

jest.mock("next/image", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/components/Penumbra/PenumbraWalletConnect", () => ({
  __esModule: true,
  default: () => null,
}));

// Relative luminance of a #rgb or #rrggbb colour (WCAG 2). Theme-dependent
// values such as "currentColor" and "transparent" have none and fail the test.
function luminance(color: string | null) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color ?? "")?.[1];
  if (!hex) throw new Error(`Not a fixed colour: ${color}`);
  const pairs = hex.length === 3 ? [...hex].map((c) => c + c) : hex.match(/../g)!;
  const [r, g, b] = pairs.map((pair) => {
    const v = parseInt(pair, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// A scanner that doesn't try inverted codes (ML Kit, plain ZXing) only reads
// dark modules on a light background, so the colours can't follow the theme.
describe.each([
  ["v1", DonationComp],
  ["v0", ZcashUAZArt],
])("%s donation QR code", (_name, Component) => {
  it("draws dark modules on a light background in every theme", () => {
    const { container } = render(<Component />);
    const [background, modules] = container.querySelectorAll('path[shape-rendering="crispEdges"]');
    const light = luminance(background.getAttribute("fill"));
    const dark = luminance(modules.getAttribute("fill"));
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThan(7);
  });
});
