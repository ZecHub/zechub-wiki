"use client";

import ZecToZatsConverter from "@/components/Converter/ZecToZatsConverter";
import { useSearchParams } from "next/navigation";
import AddressDecoder from "./AddressDecoder";
import ViewingKeyInspector from "./ViewingKeyInspector";
import LinkabilityCheck from "./LinkabilityCheck";
import PaymentRequestBuilder from "./PaymentRequestBuilder";
import PaymentRequestWidget from "./zcash-payment-widget/PaymentRequestWidget";
import PaymentUriInspector from "./PaymentUriInspector";
import Faucet from "./Faucet";
import BlockTime from "./BlockTime";
import WalletBirthday from "./WalletBirthday";
import CrosslinkTools from "./CrosslinkTools";
import DepositCheck from "./DepositCheck";
import FeeCalculator from "./FeeCalculator";
import RawTransactionDecoder from "./RawTransactionDecoder";
import MemoDecryptor from "./MemoDecryptor";
import RpcMigrationLookup from "./RpcMigrationLookup";
import type { ToolsPageMessages } from "./tool-messages";

// Tab ids double as the public URL slug, e.g. /tools?tool=address-decoder.
// Renaming one changes a shareable link, so treat them as part of the API.
type TabId =
  | "converter"
  | "payment-request"
  | "payment-request-widget"
  | "uri-inspector"
  | "address-decoder"
  | "viewing-key"
  | "fee-calculator"
  | "linkability"
  | "faucet"
  | "block-time"
  | "wallet-birthday"
  | "deposit-check"
  | "raw-tx-decoder"
  | "memo-decryptor"
  | "rpc-migration"
  | "crosslink";

interface Tab {
  id: TabId;
  label: string;
  shortLabel: string;
  badge: string;
  title: string;
  subtitle: string;
}

const TABS: Tab[] = [
  {
    id: "converter",
    label: "ZEC ↔ Zats",
    shortLabel: "Converter",
    badge: "Converter",
    title: "ZEC ↔ Zats",
    subtitle: "Precise conversion between ZEC and Zatoshi",
  },
  {
    id: "payment-request",
    label: "Payment Request",
    shortLabel: "Payment",
    badge: "ZIP-321",
    title: "Payment Request Builder",
    subtitle: "Generate zcash: URIs with QR codes for easy payment requests",
  },
  {
    id: "payment-request-widget",
    label: "PR Widget",
    shortLabel: "Widget",
    badge: "ZIP-321",
    title: "Payment Request Widget",
    subtitle: "Generate zcash: URIs with QR codes for easy payment requests",
  },
  {
    id: "uri-inspector",
    label: "URI Inspector",
    shortLabel: "Inspect",
    badge: "ZIP-321",
    title: "Payment URI Inspector",
    subtitle: "See exactly what a zcash: payment link or QR asks you to send",
  },
  {
    id: "address-decoder",
    label: "Address Decoder",
    shortLabel: "Decoder",
    badge: "Unified Address",
    title: "Address Decoder",
    subtitle: "Extract transparent, sapling & orchard receivers from a UA",
  },
  {
    id: "viewing-key",
    label: "Viewing Key",
    shortLabel: "View key",
    badge: "ZIP-316",
    title: "Viewing Key Inspector",
    subtitle: "See which pools a viewing key covers and what it reveals before you share it",
  },
  {
    id: "fee-calculator",
    label: "Fee Calculator",
    shortLabel: "Fee",
    badge: "ZIP-317",
    title: "Fee Calculator",
    subtitle: "Work out a transaction's conventional fee from its inputs and outputs",
  },
  {
    id: "linkability",
    label: "Linkability",
    shortLabel: "Linkable",
    badge: "Am I Linkable",
    title: "Linkability Check",
    subtitle: "Could a withdrawal be linked to a recent deposit by amount and timing?",
  },
  {
    id: "faucet",
    label: "Testnet Faucet",
    shortLabel: "Faucet",
    badge: "Testnet",
    title: "Zcash Testnet Faucet",
    subtitle: "Request testnet ZEC and track your claim until confirmation",
  },
  {
    id: "block-time",
    label: "Block Time",
    shortLabel: "Time",
    badge: "ZecBlock",
    title: "Block Time",
    subtitle: "Convert a Zcash block height or hash into your local timezone",
  },
  {
    id: "wallet-birthday",
    label: "Wallet Birthday",
    shortLabel: "Birthday",
    badge: "Restore",
    title: "Wallet Birthday",
    subtitle: "Find the block height to restore a wallet from, given the date you created it",
  },
  {
    id: "deposit-check",
    label: "Deposit Check",
    shortLabel: "Deposit",
    badge: "Can I Shield",
    title: "Deposit Check",
    subtitle: "Can you deposit and withdraw shielded ZEC? Checked on-chain",
  },
  {
    id: "raw-tx-decoder",
    label: "Raw TX Decoder",
    shortLabel: "Raw TX",
    badge: "ZecBlock",
    title: "Decode Raw Transaction",
    subtitle: "Decode a raw Zcash transaction locally in your browser",
  },
  {
    id: "memo-decryptor",
    label: "Decrypt Memo",
    shortLabel: "Memo",
    badge: "ZecBlock",
    title: "Decrypt Shielded Memo",
    subtitle: "Decrypt Orchard and Ironwood memos with your viewing key",
  },
  {
    id: "rpc-migration",
    label: "RPC Migration",
    shortLabel: "RPCs",
    badge: "Z3 Stack",
    title: "Z3 RPC Migration Lookup",
    subtitle:
      "Look up where legacy zcashd RPCs, ZMQ topics, and hooks moved in Zebra, Zaino, and Zallet",
  },
  {
    id: "crosslink",
    label: "Crosslink",
    shortLabel: "Xlink",
    badge: "cTAZ testnet",
    title: "Crosslink tools",
    subtitle: "Dashboards, a local explorer, and an indexer for the Crosslink testnet",
  },
];

const TOOL_PARAM = "tool";
const DEFAULT_TAB: TabId = TABS[0].id;

function tabIdFromParam(requested: string | null): TabId {
  if (requested === "get-paid") return "payment-request";
  return TABS.some((t) => t.id === requested)
    ? (requested as TabId)
    : DEFAULT_TAB;
}

export interface GeneratedConfig {
  address: string;
  amount: number;
  zecUsdRate: number;
  label: string;
  apiBase: string;
  qrData?: unknown;
  theme: string;
  target: string;
  disabled: boolean;
  [index: string]: any;
}

export default function ToolTabs({
  messages,
  locale,
}: {
  messages: ToolsPageMessages;
  locale: string;
}) {
  // `?tool=` is the only source of truth for which tool is open: it makes each
  // one linkable, survives a refresh, and moves with Back/Forward for free.
  const searchParams = useSearchParams();
  const active = tabIdFromParam(searchParams?.get(TOOL_PARAM) ?? null);

  const selectTab = (id: TabId) => {
    if (id === active) return;
    const url = new URL(window.location.href);
    url.searchParams.set(TOOL_PARAM, id);
    // pushState rather than router.push: switching tools stays instant and
    // local instead of round-tripping to the server, and Back/Forward still get
    // a real history entry. Next keeps useSearchParams in sync with it.
    window.history.pushState(null, "", url);
  };

  const current = TABS.find((t) => t.id === active)!;

  return (
    <div>
      {/* Tab bar */}
      <div className="flex w-full flex-col md:flex-row gap-2 md:gap-5">
      <div className="flex w-full shrink-0 flex-row overflow-x-auto md:w-52 md:flex-col md:overflow-visible gap-1 rounded-xl border border-slate-200 bg-slate-50/60 p-1 dark:border-white/10 dark:bg-white/[0.03] self-start">
        {TABS.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className={`
                w-[100px] md:w-full min-w-[88px] flex-none md:min-w-0 md:flex-1 relative px-2 md:px-3 py-2 md:py-2.5 rounded-lg text-center md:text-left text-[16px] md:text-sm font-semibold
                transition-all duration-200 ease-out
                ${
                  isActive
                    ? "border border-brand/50 bg-brand/15 text-brand dark:text-brand-soft"
                    : "border border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                }
              `}
            >
              <span className="hidden md:inline">{tab.label}</span>
              <span className="md:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Card */}
      <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/60 dark:border-white/10 dark:bg-white/[0.03] overflow-hidden">
        {/* Card header */}
        <div className="px-5 pt-5 pb-4 sm:px-7 sm:pt-7 sm:pb-5 border-b border-slate-200 dark:border-white/10">
          <span className="inline-block text-[11px] font-medium uppercase tracking-[0.1em] text-brand dark:text-brand-soft bg-brand/10 border border-brand/30 px-2 py-1 rounded mb-3">
            {current.badge}
          </span>
          <h2 className="m-0 text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white leading-tight">
            {current.title}
          </h2>
          <p className="mb-0 mt-1 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            {current.subtitle}
          </p>
        </div>

        {/* Card body */}
        <div className="px-5 py-6 sm:px-7 sm:py-7">
          {active === "converter" && <ZecToZatsConverter />}
          {active === "payment-request" && <PaymentRequestBuilder />}
          {active === "payment-request-widget" && <PaymentRequestWidget />}
          {active === "uri-inspector" && <PaymentUriInspector />}
          {active === "address-decoder" && <AddressDecoder />}
          {active === "viewing-key" && <ViewingKeyInspector />}
          {active === "fee-calculator" && <FeeCalculator />}
          {active === "linkability" && <LinkabilityCheck />}
          {active === "faucet" && <Faucet />}
          {active === "block-time" && <BlockTime />}
          {active === "wallet-birthday" && <WalletBirthday />}
          {active === "deposit-check" && <DepositCheck />}
          {active === "raw-tx-decoder" && (
            <RawTransactionDecoder messages={messages.rawTransactionDecoder} locale={locale} />
          )}
          {active === "memo-decryptor" && (
            <MemoDecryptor messages={messages.memoDecryptor} locale={locale} />
          )}
          {active === "rpc-migration" && <RpcMigrationLookup />}
          {active === "crosslink" && <CrosslinkTools />}
        </div>
      </div>
      </div>
    </div>
  );
}
