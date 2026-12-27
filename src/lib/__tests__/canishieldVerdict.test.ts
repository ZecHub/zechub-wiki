import { depositVerdict, parseRecord, withdrawalVerdict } from "@/lib/canishield";

const payload = (over: Record<string, unknown> = {}) => ({
  format: "canishield-service/1",
  service: { slug: "binance", name: "Binance" },
  deposit: { label: "Credited", ok: true, to: "a TEX", date: "2026-11-07", credit: "about 10 min" },
  outcomes: { total: 2, trouble: 2, latest: { result: "rejected", label: "Refused", weekOf: "2026-09-14", week: "week of 14 Sep 2026" } },
  ...over,
});

describe("Deposit Check verdicts", () => {
  it("lets the newer on-chain check decide over an older refusal, and says so", () => {
    const r = parseRecord(payload(), "binance")!;
    const v = depositVerdict(r);
    expect(v.tone).toBe("ok");
    expect(v.title).toBe("Shielded deposits work");
    expect(v.detail).toContain("7 Nov 2026");
    expect(v.detail).toContain("An older report (week of 14 Sep 2026) says refused");
  });

  it("lets a newer report decide over an older check", () => {
    const r = parseRecord(
      payload({ outcomes: { total: 1, trouble: 1, latest: { result: "held_open", label: "Held", weekOf: "2026-11-30", week: "week of 30 Nov 2026" } } }),
      "binance",
    )!;
    const v = depositVerdict(r);
    expect(v.tone).toBe("bad");
    expect(v.detail).toContain("The on-chain check on 7 Nov 2026 was credited");
  });

  it("is honest when nothing is known", () => {
    const r = parseRecord(payload({ deposit: null, outcomes: { total: 0, trouble: 0, latest: null } }), "binance")!;
    expect(depositVerdict(r)).toMatchObject({ tone: "info", title: "Not tested yet" });
    expect(withdrawalVerdict(r)).toMatchObject({ tone: "info", title: "Withdrawals not tested yet" });
  });

  it("shows a verified Ironwood withdrawal (Gemini)", () => {
    const r = parseRecord(
      payload({
        service: { slug: "gemini", name: "Gemini" },
        withdrawal: { readiness: "ironwood", label: "Verified Ironwood", meaning: "x", shielded: true, date: "2026-11-25" },
      }),
      "gemini",
    )!;
    expect(r.withdrawal).toEqual({ readiness: "ironwood", label: "Verified Ironwood", shielded: true, date: "2026-11-25" });
    const v = withdrawalVerdict(r);
    expect(v).toMatchObject({ tone: "ok", title: "Shielded withdrawals work" });
    expect(v.detail).toContain("25 Nov 2026");
  });

  it("drops a withdrawal it does not recognise instead of rendering it", () => {
    const r = parseRecord(payload({ withdrawal: { readiness: "<script>", label: "x" } }), "binance")!;
    expect(r.withdrawal).toBeNull();
  });
});
