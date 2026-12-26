import { render, screen } from "@testing-library/react";
import { COMPONENTS, STAGES } from "../zcash-infrastructure-visualizer/data";
import { InfrastructureDiagram } from "../zcash-infrastructure-visualizer/InfrastructureDiagram";

describe("Zcash infrastructure diagram", () => {
  it.each(STAGES.slice(1).map((stage) => [stage.title, stage] as const))(
    "%s: draws exactly the components the stage highlights",
    (_title, stage) => {
      render(<InfrastructureDiagram stage={stage} />);
      for (const [id, component] of Object.entries(COMPONENTS)) {
        expect(screen.queryAllByText(component.name)).toHaveLength(
          stage.highlight.includes(id) ? 1 : 0,
        );
      }
    },
  );
});
