import { daysUntil, isAhead, noticeFor, reminderDay, SAPLING_PAUSE, stageOn, type SaplingPause } from "../status";

const at = (time: string) => new Date(time);
const pause = (stage: SaplingPause["stage"]): SaplingPause => ({ ...SAPLING_PAUSE, stage, votesEnd: "2027-01-05", pause: "2027-01-12" });

describe("what the page says about the proposal", () => {
  it("is a proposal until the votes end", () => {
    expect(stageOn(at("2026-12-28T00:00:00Z"), pause("proposed"))).toBe("proposed");
    expect(stageOn(at("2027-01-05T23:59:00Z"), pause("proposed"))).toBe("proposed");
  });

  it("claims nothing old when nobody has updated it", () => {
    expect(stageOn(at("2027-01-06T00:00:00Z"), pause("proposed"))).toBe("outdated");
    expect(stageOn(at("2027-01-12T00:00:00Z"), pause("decided"))).toBe("outdated");
  });

  it("stays decided until the day of the pause", () => {
    expect(stageOn(at("2027-01-11T23:59:00Z"), pause("decided"))).toBe("decided");
  });

  it.each(["paused", "reopened", "dropped"] as const)("keeps %s until somebody changes it", (stage) => {
    expect(stageOn(at("2027-06-01T00:00:00Z"), pause(stage))).toBe(stage);
  });
});

describe("the days left", () => {
  it("are whole days in UTC, wherever the reader is", () => {
    expect(daysUntil("2027-01-12", at("2026-12-28T00:30:00Z"))).toBe(15);
    expect(daysUntil("2027-01-12", at("2026-12-28T23:59:00Z"))).toBe(15);
    expect(daysUntil("2027-01-12", at("2027-01-11T12:00:00Z"))).toBe(1);
  });

  it("are none on the day of the pause, and less than none after it", () => {
    expect(daysUntil("2027-01-12", at("2027-01-12T23:59:00Z"))).toBe(0);
    expect(daysUntil("2027-01-12", at("2027-01-13T00:00:00Z"))).toBe(-1);
  });
});

describe("the time before the pause", () => {
  it("lasts until that day, also when nobody has entered how the votes ended", () => {
    expect(isAhead(at("2027-01-08T00:00:00Z"), pause("proposed"))).toBe(true);
    expect(isAhead(at("2027-01-11T23:59:00Z"), pause("decided"))).toBe(true);
    expect(isAhead(at("2027-01-12T00:00:00Z"), pause("decided"))).toBe(false);
  });

  it("is over as soon as something else is known", () => {
    for (const stage of ["paused", "reopened", "dropped"] as const) expect(isAhead(at("2027-01-08T00:00:00Z"), pause(stage))).toBe(false);
  });

  it("has its reminder on the last Saturday, whatever day the pause is", () => {
    expect(reminderDay({ ...pause("decided"), pause: "2027-01-12" })).toBe("2027-01-09");
    expect(reminderDay({ ...pause("decided"), pause: "2027-01-10" })).toBe("2027-01-09");
    expect(reminderDay({ ...pause("decided"), pause: "2027-01-09" })).toBe("2027-01-02");
    expect(reminderDay({ ...pause("decided"), pause: "2027-03-01" })).toBe("2027-02-27");
  });
});

describe("the notice above an article", () => {
  const today = at("2026-12-28T12:00:00Z");

  it("stands where readers would otherwise learn that there's no need to hurry", () => {
    for (const path of ["zcash-tech/nu8", "zcash-tech/road-to-quantum-safe-zec", "zcash-tech/sapling", "using-zcash/recovering-funds", "using-zcash/moving-out-of-sapling"])
      expect([path, noticeFor(path, today, pause("proposed"))]).toEqual([path, "proposed"]);
    expect(noticeFor("zcash-tech/halo", today, pause("proposed"))).toBeNull();
  });

  it("stays through the last days when nobody has entered how the votes ended", () => {
    expect(noticeFor("zcash-tech/sapling", at("2027-01-11T12:00:00Z"), pause("proposed"))).toBe("proposed");
  });

  it("promises nothing about a date that is over", () => {
    expect(noticeFor("zcash-tech/sapling", at("2027-01-12T00:00:00Z"), pause("proposed"))).toBeNull();
    expect(noticeFor("zcash-tech/sapling", at("2027-01-12T00:00:00Z"), pause("decided"))).toBeNull();
  });

  it("follows the stage and goes away when there's no pause", () => {
    expect(noticeFor("zcash-tech/sapling", today, pause("decided"))).toBe("decided");
    expect(noticeFor("zcash-tech/sapling", at("2027-02-01T00:00:00Z"), pause("paused"))).toBe("paused");
    expect(noticeFor("zcash-tech/sapling", today, pause("dropped"))).toBeNull();
    expect(noticeFor("zcash-tech/sapling", today, pause("reopened"))).toBeNull();
  });

  it("warns on the FROST pages whatever happens to Sapling", () => {
    expect(noticeFor("zcash-tech/frost", today, pause("proposed"))).toBe("frost");
    expect(noticeFor("guides/zkool-multisig", today, pause("dropped"))).toBe("frost");
  });
});
