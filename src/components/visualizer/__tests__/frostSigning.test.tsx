import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PARTICIPANT_NAMES, STAGES, StageContent } from "../frost-multisig/FrostMultisigContent";

const signingStage = STAGES.find((stage) => stage.type === "signing")!;

/** The signing stage with a 3-of-5 group. */
function SigningStage() {
  const [signers, setSigners] = useState<number[]>([]);
  const toggleSigner = (i: number) =>
    setSigners((prev) => (prev.includes(i) ? prev.filter((s) => s !== i) : [...prev, i]));
  const interactive = { n: 5, t: 3, setN: jest.fn(), setT: jest.fn(), signers, toggleSigner };
  return <StageContent stage={signingStage} isAnimating interactive={interactive} />;
}

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("asks for a new signature after the group of signers changes", async () => {
  render(<SigningStage />);

  press(PARTICIPANT_NAMES[0]);
  press(PARTICIPANT_NAMES[1]);
  press("Sign Transaction");
  expect(screen.getByText("Signing Failed")).toBeInTheDocument();

  // A third signer reaches the threshold, but nobody has signed again yet.
  press(PARTICIPANT_NAMES[2]);
  expect(screen.getByText("Try it:")).toBeInTheDocument();

  press("Sign Transaction");
  expect(await screen.findByText("Valid Signature")).toBeInTheDocument();
});
