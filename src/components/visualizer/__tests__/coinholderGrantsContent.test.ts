import { slides } from "../coinholder-grants/CoinholderGrantsContent";

const votingSteps = slides.find((slide) => slide.id === "voting")?.steps.join("\n");

describe("CoinholderGrantsContent voting slide", () => {
  it("says which ZEC can vote: Ironwood at the snapshot, not Orchard", () => {
    expect(votingSteps).toContain("Ironwood pool at the snapshot block");
    expect(votingSteps).not.toContain("Orchard");
  });
});
