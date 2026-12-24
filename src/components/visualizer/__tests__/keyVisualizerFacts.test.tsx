import { render, screen } from "@testing-library/react";
import { OrchardKeyContent } from "../zcash-key-visualizer/OrchardKeyContent";

describe("Zcash Keys visualizer", () => {
  // ZIP 316: a Revision 0 Unified Address needs a shielded receiver, not Orchard.
  it("does not call the Orchard receiver required", () => {
    render(<OrchardKeyContent />);
    expect(screen.getByText("Orchard receiver (optional)")).toBeInTheDocument();
    expect(screen.queryByText(/required/)).not.toBeInTheDocument();
  });
});
