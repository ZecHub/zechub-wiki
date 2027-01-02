import { fireEvent, render, screen } from "@testing-library/react";
import Sandbox234 from "../Sandbox234";
import { ISSUED_NOW_ZEC } from "../shared";

describe("ZIP 234 sandbox after NU7", () => {
  it("shows the subsidy, block time and halvings since NU7", () => {
    const { container } = render(<Sandbox234 />);
    for (const now of ["0.52083333", "25 s", "6,132,390", "5,040,000", "1,261,440", "21 Dec 2026"]) {
      expect(container).toHaveTextContent(now);
    }
    expect(container).not.toHaveTextContent(/1\.5625|75 s|4,406,400|1,680,000|420,480|30 Sep/);
  });

  it("counts the blocks before and after NU7 at their own subsidy", () => {
    // 817,005 blocks at 1.5625 ZEC, then 155,595 at 0.52083333 ZEC
    expect(ISSUED_NOW_ZEC).toBeCloseTo(17_107_609.37448135, 4);
  });

  it("adds up today's curve without averaging across the halvings", () => {
    render(<Sandbox234 />);
    const [burn, years] = screen.getAllByRole("slider");
    fireEvent.change(burn, { target: { value: "0" } });
    fireEvent.change(years, { target: { value: "17" } });
    // Sampled like the smooth curve, it would say +9.4k.
    expect(screen.getByText("-19.0k ZEC vs today")).toBeInTheDocument();
  });
});
