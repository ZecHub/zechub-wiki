import { fireEvent, render, screen, within } from "@testing-library/react";
import FeeCalculator from "@/app/[locale]/tools/FeeCalculator";
import { networkUpgrades } from "@/app/[locale]/zcash-evolution/data/networkUpgrade";
import { BuilderStage } from "@/components/visualizer/BuildShieldedTransaction/BuildShieldedTransactionContent";
import { NetworkUpgradeContent } from "@/components/visualizer/consensus-visualizer/NetworkUpgradeContent";
import { ComparisonView } from "@/components/visualizer/zcash-pool-visualizer/ComparisonView";

beforeEach(() => {
  global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
});

describe("Build a Shielded Transaction", () => {
  const group = (name: string) => within(screen.getByText(name).parentElement!);
  const choices = (name: string) => group(name).getAllByRole("button").map((b) => b.textContent);

  it("offers only the pools the chosen one can pay", () => {
    render(<BuilderStage />);
    expect(choices("From Pool")).toEqual(["Transparent", "Sapling", "Orchard", "Ironwood"]);
    expect(choices("To Pool")).toEqual(["Transparent", "Ironwood"]);

    fireEvent.click(group("From Pool").getByRole("button", { name: "Sapling" }));
    expect(choices("To Pool")).toEqual(["Transparent", "Sapling", "Ironwood"]);
  });

  it("falls back to Ironwood when the new source can't pay the chosen pool", () => {
    render(<BuilderStage />);
    fireEvent.click(group("From Pool").getByRole("button", { name: "Sapling" }));
    fireEvent.click(group("To Pool").getByRole("button", { name: "Sapling" }));
    expect(screen.getByText(/2 Sapling$/)).toBeInTheDocument();

    fireEvent.click(group("From Pool").getByRole("button", { name: "Transparent" }));
    expect(screen.getByText(/1 transparent \+ 2 Ironwood$/)).toBeInTheDocument();
    expect(screen.getByText("0.00003000 ZEC")).toBeInTheDocument();
  });

  it("adds the fee to the amount, because both leave the wallet", () => {
    render(<BuilderStage />);
    const value = (label: string) => screen.getByText(label).nextElementSibling;
    expect(value("Est. Fee")).toHaveTextContent("0.00002000 ZEC");
    expect(value("Total")).toHaveTextContent("1.50002000 ZEC");
    expect(screen.getByText("leaves your wallet")).toBeInTheDocument();

    const amount = screen.getByRole("spinbutton");
    fireEvent.change(amount, { target: { value: "0.3" } });
    expect(value("Total")).toHaveTextContent("0.30002000 ZEC");
    fireEvent.change(amount, { target: { value: "-2" } });
    expect(value("Total")).toHaveTextContent("0.00002000 ZEC");
  });
});

describe("Fee Calculator", () => {
  const from = () => screen.getByLabelText("Paying from") as HTMLSelectElement;
  const to = () => screen.getByLabelText("Recipient in") as HTMLSelectElement;
  const open = () => [...to().options].filter((o) => !o.disabled).map((o) => o.value);

  it("starts from a payment that nodes accept", () => {
    render(<FeeCalculator />);
    expect([from().value, to().value]).toEqual(["ironwood", "ironwood"]);
    expect(open()).toEqual(["transparent", "ironwood"]);
    expect(screen.queryByTestId("fee-rejected")).toBeNull();
  });

  it("offers Sapling only to a Sapling sender", () => {
    render(<FeeCalculator />);
    fireEvent.change(from(), { target: { value: "sapling" } });
    expect(open()).toEqual(["transparent", "sapling", "ironwood"]);
    fireEvent.change(to(), { target: { value: "sapling" } });

    fireEvent.change(from(), { target: { value: "orchard" } });
    expect(to().value).toBe("ironwood");
    expect(screen.getByTestId("fee-zats")).toHaveTextContent("4,000");
  });

  it("counts Orchard spends and change separately", () => {
    render(<FeeCalculator />);
    fireEvent.change(from(), { target: { value: "orchard" } });
    expect(document.body).not.toHaveTextContent("Orchard is padded");
    fireEvent.change(document.getElementById("fee-orchardSpends")!, { target: { value: "3" } });
    expect(screen.getByTestId("fee-zats")).toHaveTextContent("6,000");
    fireEvent.change(document.getElementById("fee-orchardOutputs")!, { target: { value: "0" } });
    fireEvent.change(document.getElementById("fee-orchardSpends")!, { target: { value: "1" } });
    expect(document.body).toHaveTextContent("Orchard is padded to 2 Actions.");
  });

  it("names the padding, and only where there is some", () => {
    render(<FeeCalculator />);
    const type = (field: string, value: string) => fireEvent.change(document.getElementById(`fee-${field}`)!, { target: { value } });
    expect(document.body).not.toHaveTextContent("is padded");
    type("ironwoodOutputs", "1");
    expect(document.body).toHaveTextContent("Ironwood is padded to 2 Actions.");
    type("ironwoodSpends", "2");
    expect(document.body).not.toHaveTextContent("is padded");
    type("saplingSpends", "1");
    expect(document.body).toHaveTextContent("Sapling is padded to 2 outputs.");
    type("saplingOutputs", "2");
    expect(document.body).not.toHaveTextContent("is padded");
  });

  it("says so when counts typed by hand put new funds in a closed pool", () => {
    render(<FeeCalculator />);
    fireEvent.change(document.getElementById("fee-saplingOutputs")!, { target: { value: "1" } });
    expect(screen.getByTestId("fee-rejected")).toHaveTextContent(/Sapling.*ZIP 219/);
  });
});

describe("Value Pools", () => {
  it("compares the nine combinations that exist, Ironwood included", () => {
    render(<ComparisonView />);
    const headers = screen.getAllByText("→").map((arrow) => arrow.parentElement!.textContent);
    expect(headers).toEqual(["T→T", "T→I", "S→T", "S→S", "S→I", "O→T", "O→I", "I→T", "I→I"]);
    expect(screen.getAllByText("Maximum")).toHaveLength(2);
    expect(document.body).not.toHaveTextContent("O→O");
  });
});

describe("Consensus", () => {
  it("lists every upgrade that Zcash Evolution has", () => {
    render(<NetworkUpgradeContent />);
    const names = networkUpgrades.slice(1).map((upgrade) => upgrade.name.split(" ")[0]);
    expect(names).toContain("NU8");
    for (const name of names) expect(screen.getAllByText(new RegExp(`^${name.replace(".", "\\.")}( |$)`)).length).toBeGreaterThan(0);
  });
});
