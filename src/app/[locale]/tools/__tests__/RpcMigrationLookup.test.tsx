import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import RpcMigrationLookup from "../RpcMigrationLookup";

describe("RpcMigrationLookup", () => {
  it("filters entries by search query and shows parameter hazards", () => {
    render(<RpcMigrationLookup />);

    const search = screen.getByLabelText(/search rpc method, hook, or category/i);
    fireEvent.change(search, { target: { value: "getblock" } });

    const cards = screen.getAllByTestId("rpc-migration-entry");
    expect(cards[0]).toHaveTextContent("getblock");
    expect(cards[0]).toHaveTextContent("Zebra (:8232)");
    expect(cards[0]).toHaveTextContent(
      "Zebra rejects boolean verbosity (true/false) on getblock.",
    );
  });

  it("filters by Z3 target, sidecar mode, and entry set", () => {
    render(<RpcMigrationLookup />);

    fireEvent.change(screen.getByLabelText(/z3 target/i), {
      target: { value: "zaino" },
    });
    expect(screen.getByTestId("rpc-result-count")).toHaveTextContent(
      "Showing 5 of 5 matching entries",
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));

    fireEvent.change(screen.getByLabelText(/zcashd-compat sidecar/i), {
      target: { value: "pool_restricted" },
    });
    expect(screen.getByTestId("rpc-result-count")).toHaveTextContent(
      "Showing 3 of 3 matching entries",
    );

    fireEvent.change(screen.getByLabelText(/zcashd-compat sidecar/i), {
      target: { value: "all" },
    });
    fireEvent.change(screen.getByLabelText(/entry set/i), {
      target: { value: "z3_new" },
    });
    expect(screen.getByTestId("rpc-result-count")).toHaveTextContent(
      "Showing 19 of 19 matching entries",
    );
  });

  it("opens the snippet checker and flags legacy calls and hazards", () => {
    render(<RpcMigrationLookup />);

    fireEvent.click(
      screen.getByRole("button", {
        name: /check a script or zcash\.conf snippet/i,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Try an example" }));

    expect(screen.getByTestId("rpc-scan-summary")).toHaveTextContent(
      "Found 6 legacy references (5 call-site parameter hazards).",
    );
    expect(screen.getAllByTestId("rpc-scan-finding")).toHaveLength(6);
  });
});
