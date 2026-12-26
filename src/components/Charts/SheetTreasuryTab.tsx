"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/UI/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/UI/Table";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

// Live ZEC price via the cached same-origin CoinGecko proxy (key stays server-side).
const ZEC_PRICE_URL = "/api/prices/simple?ids=zcash&vs_currencies=usd";

const PIE_COLORS = [
  "#3b82f6",
  "#22c55e",
  "#eab308",
  "#ef4444",
  "#a855f7",
  "#06b6d4",
  "#f97316",
];
const TREASURY_CARD =
  "border-slate-300/50 dark:border-slate-600/40 shadow-none";
const TREASURY_INNER_TILE = "border-slate-300/45 dark:border-slate-600/35";
const TREASURY_TABLE_HEAD =
  "[&_tr]:border-b [&_tr]:border-slate-300/50 dark:[&_tr]:border-slate-600/40";
const TREASURY_TABLE_ROW = "border-slate-300/50 dark:border-slate-600/40";
const TREASURY_ROW_DIVIDE =
  "divide-y divide-slate-300/50 dark:divide-slate-600/40";

type FPFData = {
  Category: string[];
  // Index-aligned with Category; a category with a blank cell is null here.
  "Amount (ZEC)": (number | null)[];
  Allocation: (number | null)[];
};

type PaidOut = Record<string, string | null>;
const PAID_TOTAL = "Total Paid Out | ZEC";

type PairSection = { title: string; body: Record<string, string> };

function isNumericSummaryObject(o: Record<string, unknown>): boolean {
  if (
    "FPF" in o ||
    "Last Updated" in o ||
    "Zcash Price" in o ||
    PAID_TOTAL in o ||
    "To Be Paid Out USD | ZEC" in o
  ) {
    return false;
  }
  const vals = Object.values(o);
  if (vals.length === 0) return false;
  return vals.every((v) => typeof v === "number" && Number.isFinite(v));
}

function formatTreasuryNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  return n.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function formatUsd(n: number): string {
  return `$${n.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTreasuryFieldDisplay(
  fieldKey: string,
  value: string | number,
): string {
  if (fieldKey === "Total USD Value" || fieldKey === "USD Reserved") {
    const n =
      typeof value === "number"
        ? value
        : Number(String(value).replace(/,/g, ""));
    if (Number.isFinite(n)) return formatUsd(n);
    return value === "" ? "" : `$${value}`;
  }
  if (fieldKey.endsWith(" Price")) {
    const n =
      typeof value === "number"
        ? value
        : Number(String(value).replace(/,/g, ""));
    if (Number.isFinite(n)) {
      const opts: Intl.NumberFormatOptions = Number.isInteger(n)
        ? {}
        : { minimumFractionDigits: 2, maximumFractionDigits: 6 };
      return `$${n.toLocaleString(undefined, opts)}`;
    }
    return value === "" ? "" : `$${value}`;
  }
  if (typeof value === "number") return formatTreasuryNumber(value);
  return value;
}

// Keep the sheet's ZEC split intact even when the header shows a newer quote.
function reserveNote(
  blocks: Record<string, number>[],
  updated: string | undefined,
  sheetPrice: number,
  livePrice: number | null,
) {
  if (livePrice == null || livePrice === sheetPrice) return null;
  const fpf: Record<string, number> = Object.assign({}, ...blocks);
  const reserved = fpf["Current ZEC Value"];
  const unreserved = fpf["Unreserved ZEC (Spendable)"];
  if (reserved == null && unreserved == null) return null;

  const price = (n: number) => formatTreasuryFieldDisplay("Zcash Price", n) + " per ZEC";
  const asOf = updated ? ` as of ${updated}` : "";
  const at = sheetPrice > 0 ? ` at ${price(sheetPrice)}` : "";
  const snapshot = `Sheet amounts in ZEC${asOf}${at}.`;
  const usd = fpf["USD Reserved"];
  const balance = fpf["Total ZEC Remaining (FPF)"];
  if (usd == null || usd < 0 || balance == null || balance < 0) return snapshot;

  // Compare at the sheet's two-decimal precision and keep the split additive.
  const needed = Math.round((usd / livePrice) * 100);
  const left = Math.round(balance * 100) - needed;
  if (needed === Math.round(reserved * 100) && left === Math.round(unreserved * 100)) {
    return null;
  }
  const zec = (n: number) => formatTreasuryNumber(Math.abs(n) / 100) + " ZEC";
  const result = left < 0
    ? `${zec(left)} above the listed balance`
    : `leaving ${zec(left)} of the listed balance`;
  return `${snapshot} At ${price(livePrice)}, the USD reserve would require ${zec(needed)}, ${result}.`;
}

// Only current ZEC valuations move with its price; USD obligations stay fixed.
function applyLiveZecPrice(
  fieldKey: string,
  value: string | number,
  multiplier: number
): string | number {
  if (multiplier === 1 || multiplier <= 0) return value;

  if (fieldKey === "Total USD Value") {
    const n =
      typeof value === "number"
        ? value
        : Number(String(value).replace(/,/g, "").replace(/\$/g, ""));
    if (Number.isFinite(n)) {
      return n * multiplier;
    }
  }
  return value;
}

function extractSections(data: unknown[]) {
  let header: Record<string, string> | null = null;
  let fpf: FPFData | null = null;
  const fpfNumericBlocks: Array<Record<string, number>> = [];
  const pairSections: PairSection[] = [];
  let paidOut: PaidOut | null = null;
  let toBePaid: Record<string, string> | null = null;
  for (const item of data) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    if (
      "FPF" in o &&
      o.FPF &&
      typeof o.FPF === "object" &&
      !Array.isArray(o.FPF)
    ) {
      fpf = o.FPF as FPFData;
      continue;
    }
    if ("Last Updated" in o || "Zcash Price" in o) {
      header = o as Record<string, string>;
      continue;
    }
    if (PAID_TOTAL in o) {
      paidOut = o as PaidOut;
      continue;
    }
    if ("To Be Paid Out USD | ZEC" in o) {
      toBePaid = o as Record<string, string>;
      continue;
    }
    if (isNumericSummaryObject(o)) {
      fpfNumericBlocks.push(o as Record<string, number>);
      continue;
    }
    const keys = Object.keys(o);
    if (keys.length === 1) {
      const title = keys[0];
      const val = o[title];
      if (val && typeof val === "object" && !Array.isArray(val)) {
        const body: Record<string, string> = {};
        for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
          body[k] = v == null ? "" : String(v);
        }
        pairSections.push({ title, body });
      }
    }
  }
  return { header, fpf, fpfNumericBlocks, pairSections, paidOut, toBePaid };
}

function fpfPieRows(fpf: FPFData) {
  return fpf.Category.map((name, i) => ({
    name,
    value: fpf["Amount (ZEC)"][i] ?? 0,
  })).filter((r) => r.value > 0);
}

function paidOutPieRows(paid: PaidOut) {
  return Object.entries(paid)
    .filter(([k]) => k !== PAID_TOTAL)
    .map(([name, v]) => ({ name, value: Number(v) || 0 }))
    .filter((r) => r.value > 0);
}

function PieLegend({
  data,
}: {
  data: { name: string; value: string; color: string }[];
}) {
  return (
    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
      {data.map((item, i) => (
        <div
          key={i}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-muted/40 border border-border/40"
        >
          <span
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: item.color }}
          />
          <span className="text-sm text-muted-foreground truncate flex-1 min-w-0">
            {item.name}
          </span>
          <span className="text-sm font-mono font-semibold tabular-nums ml-2 flex-shrink-0">
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function SheetTreasuryTab() {
  const [rows, setRows] = useState<unknown[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // NEW: Live ZEC price state (added exactly as used on main ZecHub dashboard)
  const [liveZecPrice, setLiveZecPrice] = useState<number | null>(null);
  const [priceLoading, setPriceLoading] = useState(true);
  const [priceError, setPriceError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetch("/api/treasury/zec", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Treasury request returned ${res.status}`);
        const { rows } = await res.json();
        if (!Array.isArray(rows)) throw new Error("Treasury response is missing rows.");
        return rows;
      })
      .then((d) => {
        if (!cancelled) {
          setRows(d);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load ZEC treasury data.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  // Live ZEC price fetch via the same-origin CoinGecko proxy (same source as the dashboard price tile).
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    fetch(ZEC_PRICE_URL, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          const price = data?.zcash?.usd;
          if (typeof price === "number" && Number.isFinite(price) && price > 0) {
            setLiveZecPrice(price);
            setPriceError(null);
          } else {
            setPriceError("Invalid price data");
          }
        }
      })
      .catch((e) => {
        if (!cancelled) {
          console.warn("Live ZEC price fetch failed (non-blocking):", e);
          setPriceError(e instanceof Error ? e.message : "Failed to fetch live price");
        }
      })
      .finally(() => {
        if (!cancelled) setPriceLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const { header, fpf, fpfNumericBlocks, pairSections, paidOut, toBePaid } =
    useMemo(() => extractSections(rows ?? []), [rows]);

  // Revalue ZEC holdings from the sheet's quote to the live quote.
  const sheetZecPrice = useMemo(() => {
    if (!header) return 0;
    const p = header["Zcash Price"];
    const num = typeof p === "number" ? p : Number(String(p).replace(/[^0-9.]/g, ""));
    return Number.isFinite(num) ? num : 0;
  }, [header]);

  const priceMultiplier = useMemo(() => {
    if (liveZecPrice === null || sheetZecPrice <= 0) return 1;
    return liveZecPrice / sheetZecPrice;
  }, [liveZecPrice, sheetZecPrice]);

  const displayHeader = useMemo(() => {
    if (!header) return null;
    const adjusted: Record<string, string | number> = { ...header };
    if (liveZecPrice !== null) {
      adjusted["Zcash Price"] = liveZecPrice.toString();
    }
    return adjusted;
  }, [header, liveZecPrice]);

  // The FPF balance is ZEC, but its reserved dollar obligations are fixed.
  const adjustedFpfNumericBlocks = useMemo(() => {
    if (priceMultiplier === 1) return fpfNumericBlocks;
    return fpfNumericBlocks.map((block) => {
      const adjustedBlock: Record<string, number> = { ...block };
      Object.keys(adjustedBlock).forEach((k) => {
        adjustedBlock[k] = Number(applyLiveZecPrice(k, adjustedBlock[k], priceMultiplier)) as number;
      });
      return adjustedBlock;
    });
  }, [fpfNumericBlocks, priceMultiplier]);

  const reserve = reserveNote(fpfNumericBlocks, header?.["Last Updated"], sheetZecPrice, liveZecPrice);
  const reserveLabels: Record<string, string> = {
    "Current ZEC Value": "Reserved ZEC (sheet)",
    "Unreserved ZEC (Spendable)": "Unreserved ZEC (sheet)",
  };

  // UM and NAM balances retain their own sheet valuations.
  const adjustedPairSections = useMemo(() => {
    if (priceMultiplier === 1) return pairSections;
    return pairSections.map(({ title, body }) => {
      if (!("Total ZEC Remaining" in body)) return { title, body };
      const adjustedBody: Record<string, string> = { ...body };
      Object.keys(adjustedBody).forEach((k) => {
        adjustedBody[k] = String(applyLiveZecPrice(k, adjustedBody[k], priceMultiplier));
      });
      return { title, body: adjustedBody };
    });
  }, [pairSections, priceMultiplier]);

  const fpfPie = useMemo(() => (fpf ? fpfPieRows(fpf) : []), [fpf]);
  const paidPie = useMemo(
    () => (paidOut ? paidOutPieRows(paidOut) : []),
    [paidOut],
  );

  const reported = paidOut?.[PAID_TOTAL];
  // Sum every line item the table lists, in whole cents, including refunds and zeros.
  const itemsCents = Object.entries(paidOut ?? {}).reduce(
    (sum, [k, v]) => (k === PAID_TOTAL || v == null ? sum : sum + Math.round(Number(v) * 100)),
    0,
  );
  const showItemsSum = paidPie.length > 0 &&
    (reported == null || itemsCents !== Math.round(Number(reported) * 100));

  if (loading) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Loading treasury sheet…
      </div>
    );
  }
  if (error) {
    return <div className="p-8 text-center text-red-500">{error}</div>;
  }
  if (!rows?.length) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No treasury data.
      </div>
    );
  }
  return (
    <div className="space-y-8">
      {displayHeader && (
        <Card className={TREASURY_CARD}>
          <CardHeader>
            <CardTitle>Treasury overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              {Object.entries(displayHeader).map(([k, v]) => (
                <div
                  key={k}
                  className={`rounded-xl border bg-muted/30 p-4 ${TREASURY_INNER_TILE}`}
                >
                  <div className="text-muted-foreground">{k}</div>
                  <div className="text-lg font-semibold mt-1">
                    {formatTreasuryFieldDisplay(k, v)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {fpfPie.length > 0 && (
          <Card className={TREASURY_CARD}>
            <CardHeader>
              <CardTitle>ZEC Treasury</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={fpfPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={110}
                    paddingAngle={2}
                  >
                    {fpfPie.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload?.length) {
                        const item = payload[0];
                        const color = item.payload.fill;
                        return (
                          <div
                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3"
                            style={{
                              borderLeftColor: color,
                              borderLeftWidth: 3,
                            }}
                          >
                            <p
                              className="text-sm font-medium"
                              style={{ color }}
                            >
                              {item.name}
                            </p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                             {item?.value != null ? item.value.toLocaleString() : "0"} ZEC
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <PieLegend
                data={fpfPie.map((d, i) => ({
                  name: d.name,
                  value: `${d.value.toLocaleString()} ZEC`,
                  color: PIE_COLORS[i % PIE_COLORS.length],
                }))}
              />
            </CardContent>
          </Card>
        )}
        {paidPie.length > 0 && (
          <Card className={TREASURY_CARD}>
            <CardHeader className="imd:flex-row imd:items-center justify-between">
              <CardTitle>USD Paid out to date</CardTitle>
              {showItemsSum ? (
                <dl className="text-sm text-muted-foreground font-normal tabular-nums">
                  {reported != null && (
                    <div className="flex justify-between gap-4">
                      <dt>Reported in sheet</dt>
                      <dd>{formatUsd(Number(reported))}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt>Sum of listed items</dt>
                    <dd>{formatUsd(itemsCents / 100)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground font-normal">
                  Total: {formatUsd(Number(reported))}
                </p>
              )}
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={paidPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={110}
                    paddingAngle={2}
                  >
                    {paidPie.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload?.length) {
                        const item = payload[0];
                        const color = item.payload.fill;
                        return (
                          <div
                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3"
                            style={{
                              borderLeftColor: color,
                              borderLeftWidth: 3,
                            }}
                          >
                            <p
                              className="text-sm font-medium"
                              style={{ color }}
                            >
                              {item.name}
                            </p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                              {formatUsd(Number(item.value))}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <PieLegend
                data={paidPie.map((d, i) => ({
                  name: d.name,
                  value: formatUsd(d.value),
                  color: PIE_COLORS[i % PIE_COLORS.length],
                }))}
              />
            </CardContent>
          </Card>
        )}
      </div>
      {fpf && (
        <Card className={TREASURY_CARD}>
          <CardHeader>
            <CardTitle>FPF</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader className={TREASURY_TABLE_HEAD}>
                <TableRow className={TREASURY_TABLE_ROW}>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount (ZEC)</TableHead>
                  <TableHead className="text-right">Allocation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fpf.Category.map((cat, i) => (
                  <TableRow key={`${cat}-${i}`} className={TREASURY_TABLE_ROW}>
                    <TableCell className="font-medium">{cat}</TableCell>
                    <TableCell className="text-right font-mono">
                      {fpf["Amount (ZEC)"][i] != null
                        ? fpf["Amount (ZEC)"][i].toLocaleString()
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fpf.Allocation[i] != null
                        ? `${fpf.Allocation[i].toLocaleString()}%`
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {adjustedFpfNumericBlocks.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4">
            FPF balances &amp; reserves
          </h3>
          {reserve && <p className="mb-4 text-sm text-muted-foreground">{reserve}</p>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {adjustedFpfNumericBlocks.map((block, i) => (
              <Card key={i} className={TREASURY_CARD}>
                <CardContent className={`pt-6 ${TREASURY_ROW_DIVIDE}`}>
                  {Object.entries(block).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex justify-between gap-4 text-sm py-2.5 first:pt-0"
                    >
                      <span className="text-muted-foreground">
                        {reserve ? reserveLabels[k] ?? k : k}
                      </span>
                      <span className="font-mono font-medium tabular-nums">
                        {formatTreasuryFieldDisplay(k, v)}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
      {adjustedPairSections.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {adjustedPairSections.map(({ title, body }) => (
            <Card key={title} className={TREASURY_CARD}>
              <CardHeader>
                <CardTitle className="text-lg">{title}</CardTitle>
              </CardHeader>
              <CardContent className={TREASURY_ROW_DIVIDE}>
                {Object.entries(body).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex justify-between gap-4 text-sm py-2.5 first:pt-0"
                  >
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-mono font-medium">
                      {formatTreasuryFieldDisplay(k, v)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {paidOut && (
        <Card className={TREASURY_CARD}>
          <CardHeader>
            <CardTitle>Total Paid Out USD | ZEC</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {Object.entries(paidOut).map(([k, v]) => v == null ? null : (
                  <TableRow key={k} className={TREASURY_TABLE_ROW}>
                    <TableCell
                      className={
                        k === PAID_TOTAL ? "font-semibold" : ""
                      }
                    >
                      {k === PAID_TOTAL && showItemsSum ? "Sheet total" : k}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatUsd(Number(v))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {toBePaid && (
        <Card className={TREASURY_CARD}>
          <CardHeader>
            <CardTitle>To Be Paid Out USD | ZEC</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {Object.entries(toBePaid).map(([k, v]) => (
                  <TableRow key={k} className={TREASURY_TABLE_ROW}>
                    <TableCell
                      className={
                        k === "To Be Paid Out USD | ZEC" ? "font-semibold" : ""
                      }
                    >
                      {k}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      ${Number(v).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
