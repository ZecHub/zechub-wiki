'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { addressNotices, readRevision2Address, type AddressNotice } from '@/lib/zip316/unifiedAddress';

/*
 * UNIFIED ADDRESS DECODER
 * Uses @dismad/zaddr-wasm-parser (Rust → WASM, NU8 / PQ support)
 * Browser equivalent of: zcash-cli z_listunifiedreceivers <address>
 *
 * Do not import the package root. That file statically imports the .wasm and
 * hits a Turbopack/Vercel URL bug. Load bg.js + public/wasm ourselves.
 */

interface AddressReceivers {
  p2pkh: string | null;
  p2sh: string | null;
  sapling: string | null;
  orchard: string | null;
  tex: string | null;
  pq: string | null;
}

interface ZaddrModuleAny {
  __wbg_set_wasm?: (val: unknown) => void;
  isZcashAddressValid?: (addr: string) => boolean;
  getZcashAddressType?: (addr: string) => string;
  getAddressReceivers?: (addr: string) => AddressReceivers;
  is_valid_zcash_address?: (addr: string) => boolean;
  get_zcash_address_type?: (addr: string) => string;
  get_address_receivers?: (addr: string) => AddressReceivers;
  [key: string]: unknown;
}

function QRCode({ value, size = 176 }: { value: string; size?: number }) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      bgColor="#ffffff"
      fgColor="#151e29"
      level="M"
    />
  );
}

function BonsaiIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
    >
      {/* pot */}
      <path d="M9 24h14l-1.6 4.2a1.2 1.2 0 0 1-1.1.8H11.7a1.2 1.2 0 0 1-1.1-.8L9 24z" fill="#a16207" />
      <rect x="8" y="21.5" width="16" height="3" rx="0.6" fill="#ca8a04" />
      {/* trunk */}
      <path
        d="M16 22c0-2.6-.6-4.2-1.1-5.8-.4-1-.8-1.8-.5-2.8.2-.5.7-.9 1.3-.7.5.1.9.5.9 1.1 0 1.6-.7 2.9-.2 4.2.3.9.9 1.7 1.5 2.3"
        stroke="#78350f"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      {/* canopy */}
      <circle cx="11.5" cy="12.5" r="3.6" fill="#16a34a" />
      <circle cx="17.5" cy="11" r="4.2" fill="#15803d" />
      <circle cx="14.5" cy="8.5" r="3.1" fill="#22c55e" />
      <circle cx="20" cy="14" r="2.4" fill="#166534" />
    </svg>
  );
}

const RECEIVER_META: Record<string, { label: string; icon: string; accent: string }> = {
  p2pkh: { label: 'Transparent (P2PKH)', icon: '◇', accent: '#64748b' },
  p2sh: { label: 'Script (P2SH)', icon: '◈', accent: '#6b7280' },
  sapling: { label: 'Sapling', icon: '✦', accent: '#34d399' },
  orchard: { label: 'Orchard', icon: '❋', accent: '#a78bfa' },
  tex: { label: 'TEX (P2PKH wrapped)', icon: '⬡', accent: '#fb923c' },
  pq: { label: 'Post-quantum transparent (Bonsai)', icon: "bonsai", accent: '#22c55e' },
  unknown: { label: 'Not recognised by this tool', icon: '?', accent: '#64748b' },
  full: { label: 'Full Address', icon: '⬡', accent: '#147DF6' },
};

const INPUT_CLASS = [
  'w-full bg-zinc-50 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040]',
  'focus:border-brand focus:ring-2 focus:ring-brand/15',
  'rounded-xl px-4 py-3.5 text-[15px] font-medium outline-none transition-all duration-200',
  'text-zinc-900 dark:text-white placeholder-zinc-300 dark:placeholder-[#2d3e50]',
].join(' ');

const LABEL_CLASS =
  'block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-[#5a6a7e] mb-1.5 ml-1';

const WASM_URL = '/wasm/zaddr_wasm_parser_bg.wasm';
const WASM_IMPORT_MODULE = './zaddr_wasm_parser_bg.js';

/**
 * Type badge for a Revision 2 address (zu1, tu1). It comes from the receivers,
 * not the prefix: zu is always shielded-only, and only some tu are post-quantum.
 */
function revision2Label(addr: string): string | null {
  const info = readRevision2Address(addr);
  if (!info) return null;
  const { network, receivers, shieldedOnly } = info;
  let label = 'Unified';
  if (shieldedOnly) label += ', shielded only';
  else if (receivers.includes('pq')) label += ', post-quantum transparent receiver';
  else if (receivers.includes('p2pkh') || receivers.includes('p2sh')) label += ', can be paid transparently';
  return network === 'mainnet' ? label : `${label} (${network})`;
}

export default function AddressDecoder() {
  const [input, setInput] = useState('');
  const [receivers, setReceivers] = useState<Array<{ key: string; address: string }>>([]);
  const [addressType, setAddressType] = useState<string | null>(null);
  const [notices, setNotices] = useState<AddressNotice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [wasmReady, setWasmReady] = useState(false);
  const [wasmError, setWasmError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedQR, setSelectedQR] = useState<string | null>(null);

  const moduleRef = useRef<ZaddrModuleAny | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadWasm() {
      try {
        const res = await fetch(WASM_URL);
        if (!res.ok) {
          throw new Error(`wasm fetch ${res.status} ${WASM_URL}`);
        }
        const bytes = await res.arrayBuffer();

        const bg: ZaddrModuleAny = await import(
          '@dismad/zaddr-wasm-parser/zaddr_wasm_parser_bg.js'
        );
        if (typeof bg.__wbg_set_wasm !== 'function') {
          throw new Error('zaddr_wasm_parser_bg.js missing __wbg_set_wasm');
        }

        const compiled = await WebAssembly.compile(bytes);
        const importMods = [
          ...new Set(WebAssembly.Module.imports(compiled).map((i) => i.module)),
        ];
        const importObject: Record<string, ZaddrModuleAny> = {};
        for (const name of importMods) {
          importObject[name] = bg;
        }
        if (importMods.length === 0) {
          importObject[WASM_IMPORT_MODULE] = bg;
        }

        const instance = await WebAssembly.instantiate(
          compiled,
          importObject as unknown as WebAssembly.Imports,
        );
        bg.__wbg_set_wasm(instance.exports);
        const start = (instance.exports as { __wbindgen_start?: () => void }).__wbindgen_start;
        if (typeof start === 'function') start();

        if (!cancelled) {
          moduleRef.current = bg;
          setWasmReady(true);
        }
      } catch (err: unknown) {
        console.error('[AddressDecoder] WASM load failed:', err);
        if (!cancelled) {
          setWasmError(err instanceof Error ? err.message : 'Failed to load WASM module');
        }
      }
    }

    loadWasm();
    return () => {
      cancelled = true;
    };
  }, []);

  const decode = useCallback(() => {
    setError(null);
    setReceivers([]);
    setAddressType(null);
    setNotices([]);
    setSelectedQR(null);

    const addr = input.trim();
    if (!addr || !moduleRef.current) return;

    setLoading(true);
    try {
      const mod = moduleRef.current;
      const validateFn = mod.isZcashAddressValid ?? mod.is_valid_zcash_address;
      const typeFn = mod.getZcashAddressType ?? mod.get_zcash_address_type;
      const receiversFn = mod.getAddressReceivers ?? mod.get_address_receivers;

      if (!validateFn || !receiversFn) {
        setError('WASM module loaded but expected functions not found');
        setLoading(false);
        return;
      }

      if (!validateFn(addr)) {
        setError(addressNotices(addr).find((notice) => notice.blocked)?.message ?? 'Not a valid Zcash address');
        setLoading(false);
        return;
      }

      const label = revision2Label(addr);
      if (label) {
        setAddressType(label);
        setNotices(addressNotices(addr));
      } else if (typeFn) {
        setAddressType(typeFn(addr));
      }

      const result: AddressReceivers = receiversFn(addr);
      const list: Array<{ key: string; address: string }> = [];
      if (result.p2pkh) list.push({ key: 'p2pkh', address: result.p2pkh });
      if (result.p2sh) list.push({ key: 'p2sh', address: result.p2sh });
      if (result.sapling) list.push({ key: 'sapling', address: result.sapling });
      if (result.orchard) list.push({ key: 'orchard', address: result.orchard });
      if (result.tex) list.push({ key: 'tex', address: result.tex });
      // The parser returns a receiver it doesn't know in the pq field, as "unknown:0x05".
      const unknown = readRevision2Address(addr)?.unknown.map((typecode) => `unknown:0x${typecode.toString(16).padStart(2, '0')}`) ?? [];
      if (result.pq?.startsWith('unknown:')) {
        if (unknown.length === 0) unknown.push(result.pq);
      } else if (result.pq) {
        list.push({ key: 'pq', address: result.pq });
      }
      if (unknown.length > 0) list.push({ key: 'unknown', address: unknown.join(', ') });
      list.push({ key: 'full', address: addr });
      setReceivers(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to decode address');
    } finally {
      setLoading(false);
    }
  }, [input]);

  useEffect(() => {
    if (!wasmReady) return;
    const t = setTimeout(decode, 200);
    return () => clearTimeout(t);
  }, [input, decode, wasmReady]);

  const copy = (text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const getMeta = (key: string) =>
    RECEIVER_META[key] || { label: key, icon: '•', accent: '#64748b' };

  const isPqType = addressType?.toLowerCase().includes('post-quantum') ?? false;

  return (
    <div className="w-full space-y-4">
      {wasmError && (
        <div className="rounded-xl bg-amber-500/5 border border-amber-500/15 px-4 py-3.5 space-y-2.5">
          <p className="text-[13px] text-amber-400 font-semibold">Failed to initialize WASM decoder</p>
          <p className="text-[12px] text-zinc-500 dark:text-[#5a6a7e] leading-relaxed">
            This tool requires{' '}
            <code className="text-brand dark:text-brand-soft text-[11px]">@dismad/zaddr-wasm-parser</code> to
            decode addresses in the browser.
          </p>
          <details className="text-[11px]">
            <summary className="text-zinc-400 dark:text-[#4a5a6e] cursor-pointer hover:text-brand transition-colors">
              Error details
            </summary>
            <pre className="mt-2 text-[10px] text-red-400/70 bg-zinc-100 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040] rounded-lg px-3 py-2 overflow-x-auto whitespace-pre-wrap">
              {wasmError}
            </pre>
          </details>
        </div>
      )}

      {wasmReady && (
        <div className="flex items-center gap-2 ml-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] font-mono text-emerald-400/70">WASM decoder ready (NU8)</span>
        </div>
      )}

      <div>
        <label className={LABEL_CLASS}>Zcash Address</label>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            wasmReady
              ? 'Paste any Zcash address (t1, zs1, u1, tu1, zu1, tex1...)'
              : wasmError
                ? 'WASM decoder unavailable'
                : 'Loading WASM decoder...'
          }
          disabled={!wasmReady}
          className={`${INPUT_CLASS} ${!wasmReady ? 'opacity-50 cursor-not-allowed' : ''}`}
        />
      </div>

      {!wasmReady && !wasmError && (
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-4 h-4 border-2 border-brand/20 border-t-brand rounded-full animate-spin" />
          <span className="text-[12px] text-zinc-400 dark:text-[#4a5a6e]">Initializing WASM decoder...</span>
        </div>
      )}

      {addressType && (
        <div className="ml-1">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded border ${
              isPqType
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : 'bg-brand/10 border-brand/15 text-brand dark:text-brand-soft'
            }`}
          >
            {addressType}
          </span>
          {notices.map(({ blocked, message }) => (
            <p key={message} className={`mt-2 text-[13px] ${blocked ? 'text-red-400' : 'text-amber-700 dark:text-amber-300'}`}>
              {message}
            </p>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-500/5 border border-red-500/15 px-4 py-3">
          <p className="text-[13px] text-red-400 font-medium">{error}</p>
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-4">
          <div className="w-5 h-5 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />
        </div>
      )}

      {!input && wasmReady && (
        <div className="rounded-xl bg-brand/5 border border-brand/10 px-5 py-4">
          <p className="text-sm text-zinc-500 dark:text-[#5a6a7e] leading-relaxed">
            <span className="font-bold text-brand dark:text-brand-soft">Unified Addresses</span> bundle multiple receiver
            types into a single address. Paste any Zcash address above to decode its receivers and
            generate individual QR codes.
          </p>
          <p className="text-xs text-zinc-400 dark:text-[#3d4e60] mt-2 font-mono">
            Supports: t1 · t3 · zs1 · u1 · zu1 (shielded only) · tu1 (may be post-quantum) · tex1
          </p>
        </div>
      )}

      {receivers.length > 0 && (
        <div className="space-y-2.5">
          {receivers.map((r) => {
            const meta = getMeta(r.key);
            const isOpen = selectedQR === r.key;
            const isCopied = copiedId === r.key;

            return (
              <div
                key={r.key}
                onClick={() => setSelectedQR(isOpen ? null : r.key)}
                className={`rounded-xl border transition-all duration-200 cursor-pointer ${
                  isOpen
                    ? 'bg-zinc-50 dark:bg-[#0f1720] border-brand/25'
                    : 'bg-zinc-50 dark:bg-[#111b27] border-zinc-200 dark:border-[#1e2d3d] hover:border-zinc-300 dark:hover:border-[#2d3e50]'
                }`}
              >
                <div className="flex items-center gap-3 px-4 py-3">
                  <span
                    className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-base"
                    style={{ backgroundColor: `${meta.accent}12`, color: meta.accent }}
                  >
                    {meta.icon === 'bonsai' ? (
                      <BonsaiIcon className="w-7 h-7" />
                    ) : (
                      meta.icon
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold" style={{ color: meta.accent }}>
                      {meta.label}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400 dark:text-[#3d4e60] truncate mt-0.5">
                      {r.address}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      copy(r.address, r.key);
                    }}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-200 border ${
                      isCopied
                        ? 'bg-brand border-brand text-white'
                        : 'bg-transparent border-zinc-200 dark:border-[#1e2d3d] text-zinc-400 dark:text-[#4a5a6e] hover:border-brand/50 hover:text-brand'
                    }`}
                  >
                    {isCopied ? 'Copied' : 'Copy'}
                  </button>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`flex-shrink-0 text-zinc-300 dark:text-[#2d3e50] transition-transform duration-200 stroke-current ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
                {isOpen && (
                  <div className="flex justify-center pb-4 pt-1">
                    <div className="p-3 bg-white rounded-xl shadow-lg shadow-black/5 border border-zinc-100 dark:border-[#1e2d3d]">
                      <QRCode value={r.address} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
