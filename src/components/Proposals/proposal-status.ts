// In DAO DAO a passed proposal becomes "executed" (or "execution_failed") once
// it is run, and a rejected one becomes "closed" once its deposit is returned.
const PASSED = ["passed", "executed", "execution_failed"];
const REJECTED = ["rejected", "closed"];

export const isPassed = (status: string) =>
  PASSED.includes(status.toLowerCase());

export const isRejected = (status: string) =>
  REJECTED.includes(status.toLowerCase());
