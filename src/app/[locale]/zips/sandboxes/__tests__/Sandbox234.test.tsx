import { render, screen } from "@testing-library/react";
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
});
