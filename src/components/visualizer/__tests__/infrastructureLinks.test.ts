import { COMPONENTS } from "../zcash-infrastructure-visualizer/data";

describe("Zcash infrastructure visualizer links", () => {
  it("opens a different page or section for every component", () => {
    const links = Object.values(COMPONENTS).map(({ docs }) => docs);

    expect(new Set(links).size).toBe(links.length);
  });
});
