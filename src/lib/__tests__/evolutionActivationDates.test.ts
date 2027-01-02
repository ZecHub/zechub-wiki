import { networkUpgrades } from "@/app/[locale]/zcash-evolution/data/networkUpgrade";

// UTC timestamps of each Mainnet activation block, read from a block explorer
// (api.blockchair.com/zcash/dashboards/block/<height>). The rest of the wiki gives
// activation dates in UTC, so the Evolution timeline should too.
const MAINNET_ACTIVATION_UTC: Record<number, string> = {
  347500: "2018-06-26T01:37:31Z",
  419200: "2018-10-29T02:15:37Z",
  653600: "2019-12-11T21:50:05Z",
  903000: "2020-07-16T10:56:08Z",
  1046400: "2020-11-18T12:34:16Z",
  1687104: "2022-05-31T17:50:05Z",
  2726400: "2024-11-23T11:02:59Z",
  3146400: "2025-11-24T19:56:42Z",
  3364600: "2026-06-03T04:03:08Z",
  3428143: "2026-07-28T14:07:23Z",
  3543405: "2026-11-06T02:34:02Z",
  3685000: "2026-12-17T03:33:10Z",
};

function utcDay(label: string): string {
  const d = new Date(`${label} 12:00 UTC`);
  if (Number.isNaN(d.getTime())) throw new Error(`Unparseable date: ${label}`);
  return d.toISOString().slice(0, 10);
}

describe("Zcash Evolution activation dates", () => {
  const activated = networkUpgrades.filter((u) => u.blockHeight !== null && u.blockHeight > 0);

  it.each(activated.map((u) => [u.name, u] as const))("%s shows the UTC day of its activation block", (_name, u) => {
    const expected = MAINNET_ACTIVATION_UTC[u.blockHeight as number];
    expect(expected).toBeDefined();
    const day = expected.slice(0, 10);
    expect(utcDay(u.date)).toBe(day);
    const mainnet = u.networkRollout?.find((r) => r.network === "Mainnet");
    if (mainnet) {
      expect(utcDay(mainnet.date)).toBe(day);
      expect(mainnet.activationHeight).toBe(u.blockHeight);
    }
  });

  it("writes NU7's date the same way as the other cards", () => {
    const nu7 = networkUpgrades.find((u) => u.id === "nu7");
    expect(nu7?.date).toBe("November 6, 2026");
  });
});
