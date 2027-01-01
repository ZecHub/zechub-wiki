import { fireEvent, render, screen } from "@testing-library/react";
import RawTransactionDecoder from "../RawTransactionDecoder";
import dictionary from "../../../../../dictionaries/en.json";
import transactions from "@/lib/__tests__/fixtures/raw-transactions.json";

const messages = dictionary.toolsPage.rawTransactionDecoder;

function decode(hex: string) {
  render(<RawTransactionDecoder messages={messages} locale="en" />);
  fireEvent.change(screen.getByLabelText(messages.inputLabel), {
    target: { value: hex },
  });
  fireEvent.click(screen.getByRole("button", { name: messages.decodeButton }));
}

const count = (label: string) =>
  screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;

describe("RawTransactionDecoder summary", () => {
  it("counts the spend and outputs of a fully shielded Sapling transaction", () => {
    decode(transactions.sapling.hex);

    expect(count("Transparent inputs")).toBe("0");
    expect(count("Sapling spends")).toBe("1");
    expect(count("Sapling outputs")).toBe("2");
    expect(screen.queryByText("Sprout JoinSplits")).not.toBeInTheDocument();
    expect(screen.queryByText("Post-quantum outputs")).not.toBeInTheDocument();
  });

  it("counts Sprout JoinSplits", () => {
    decode(transactions.sprout.hex);

    expect(count("Sprout JoinSplits")).toBe("1");
  });

  it("counts post-quantum outputs apart from transparent outputs", () => {
    decode(transactions.postQuantum.hex);

    expect(count("Transparent outputs")).toBe("2");
    expect(count("Post-quantum inputs")).toBe("0");
    expect(count("Post-quantum outputs")).toBe("1");
  });
});
