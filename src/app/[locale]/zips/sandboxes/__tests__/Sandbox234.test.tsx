import { fireEvent, render, screen } from "@testing-library/react";
import Sandbox234 from "../Sandbox234";

describe("ZIP 234 sandbox baseline after NU7", () => {
  it("shows the post-NU7 subsidy, block time and halving schedule", () => {
    const { container } = render(<Sandbox234 />);
    const text = container.textContent ?? "";

    expect(screen.getByText("0.52083333")).toBeInTheDocument();
    expect(screen.getByText("ZEC/block (post-NU7)")).toBeInTheDocument();
    expect(screen.getByText("25 s")).toBeInTheDocument();
    expect(screen.getByText("issued by 21 Dec 2026")).toBeInTheDocument();
    expect(text).toContain("6,132,390");
    expect(text).toContain("5,040,000");
    expect(text).toContain("1,261,440");

    for (const old of ["1.5625", "post-NU6", "4,406,400", "1,680,000", "420,480", "30 Sep 2026"]) {
      expect(text).not.toContain(old);
    }
    expect(screen.queryByText("75 s")).not.toBeInTheDocument();
  });

  it("labels the baseline as scheduled issuance and says ZIP 234 was replaced by ZIP 237", () => {
    const { container } = render(<Sandbox234 />);
    const text = container.textContent ?? "";

    expect(screen.getByText("Scheduled issuance")).toBeInTheDocument();
    expect(text).toContain("ZIP 237");
    expect(text).toContain("8,939,664");
    expect(text).not.toContain("vs today");
  });

  it("at burn 0 and 17 years shows the smooth curve issuing about 19k ZEC less", () => {
    render(<Sandbox234 />);
    const [burn, years] = screen.getAllByRole("slider");
    fireEvent.change(burn, { target: { value: "0" } });
    fireEvent.change(years, { target: { value: "17" } });

    // Scheduled supply after 17 years is 20,798,537.98 ZEC (whole blocks);
    // the sampled smooth curve reaches about 20,779,586.71 ZEC.
    const delta = screen.getByText(/k ZEC vs (today|scheduled)$/);
    const k = parseFloat(delta.textContent ?? "");
    expect(k).toBeLessThan(-15);
    expect(k).toBeGreaterThan(-25);
    expect(delta).toHaveTextContent(/vs scheduled$/);
  });
});
