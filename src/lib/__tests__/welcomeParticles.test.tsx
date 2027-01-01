import { render } from "@testing-library/react";
import WelcomePage from "@/app/[locale]/welcome/page";

jest.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/components/Christmas/FooterChristmas", () => ({
  FooterChristmasTop: () => null,
  FooterChristmasBottom: () => null,
}));

it("draws the 18 floating and 18 rising particles", () => {
  const { container } = render(<WelcomePage />);
  const particles = [...container.querySelectorAll<HTMLElement>("main > span")];
  const rising = particles.filter((p) => p.style.bottom !== "");
  expect(rising).toHaveLength(18);
  expect(particles).toHaveLength(36);
});
