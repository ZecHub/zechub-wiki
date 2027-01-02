import { render } from "@testing-library/react";
import SlideOutro from "../distributed-databases/slides/SlideOutro";

it("Distributed Databases: the closing sentences are complete", () => {
  const { container } = render(<SlideOutro progress={1} isPlaying={false} />);
  const text = container.textContent!.replace(/\s+/g, " ");

  expect(text).toContain("Critical Takeaway");
  expect(text).toContain("Blockchains win on trustlessness");
  expect(text).toContain("If you can't, pay for consensus.");
  expect(text).not.toMatch(/&\w+;/);
});
