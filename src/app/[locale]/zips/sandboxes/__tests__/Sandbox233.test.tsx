import { render, screen } from "@testing-library/react";
import Sandbox233 from "../Sandbox233";

describe("ZIP 233 sandbox after NU7", () => {
  it("scopes the zero burn to ZIP 233 and names ZIP 237 for reissuance", () => {
    const { container } = render(<Sandbox233 />);
    const text = container.textContent ?? "";

    expect(screen.getByText("automatic ZIP 233 burn")).toBeInTheDocument();
    expect(text).toContain("current post-NU7 rate");
    expect(text).toContain("ZIP 237");

    for (const old of ["automatic protocol burn", "post-NU6", "Combined with ZIP 234"]) {
      expect(text).not.toContain(old);
    }
  });
});
