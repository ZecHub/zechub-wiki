import { render } from "@testing-library/react";
import { CompleteVisualization } from "../zk-SNARK-proof/CompleteVisualization";

describe("the last step of the zk-SNARK lesson", () => {
  // A viewing key can be handed to an accountant or an auditor because it
  // cannot spend. Spending takes the spending key.
  it("lets the viewing key see the note and only the spending key spend it", () => {
    const text = render(<CompleteVisualization />).container.textContent!.replace(/\s+/g, " ");

    expect(text).toContain("viewing key lets him see the note he received");
    expect(text).toContain("only his spending key can spend it");
    expect(text).not.toMatch(/spend[^.]*using his viewing key/);
  });
});
