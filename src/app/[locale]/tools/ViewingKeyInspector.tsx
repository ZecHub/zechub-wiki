'use client';

import React, { useState, useEffect, useRef } from 'react';
import { KeyRound } from 'lucide-react';
import { inspectViewingKey, ViewingKeyError, type KeyInspection } from '@/lib/zip316/viewingKey';
import { Modal } from './zcash-payment-widget/PaymentRequestWidgetCodeSnippet';

/*
 * VIEWING KEY INSPECTOR
 * Decodes a Unified Full/Incoming Viewing Key (ZIP 316) or a Sapling extended
 * full viewing key (ZIP 32) locally and explains what a holder of it can see.
 * Nothing is sent over the network.
 *
 * Like the Payment Request widget's snippet, the inspector opens in a modal so a
 * long key can never widen the /tools page. Opening the tool (a click or a
 * `?tool=viewing-key` link) opens the modal; closing it drops the pasted key.
 */

const ITEM_META: Record<string, { icon: string; accent: string; text: string }> = {
  '0': { icon: '◇', accent: '#64748b', text: 'text-[#64748b]' },
  '1': { icon: '◈', accent: '#6b7280', text: 'text-[#6b7280]' },
  '2': { icon: '✦', accent: '#34d399', text: 'text-emerald-700 dark:text-[#34d399]' },
  '3': { icon: '❋', accent: '#a78bfa', text: 'text-violet-700 dark:text-[#a78bfa]' },
  '224': { icon: '⧗', accent: '#fb923c', text: 'text-orange-700 dark:text-[#fb923c]' },
  '225': { icon: '⧗', accent: '#fb923c', text: 'text-orange-700 dark:text-[#fb923c]' },
  null: { icon: '✦', accent: '#34d399', text: 'text-emerald-700 dark:text-[#34d399]' },
};

// Official ZIP 316 test vector (zcash-test-vectors, unified_full_viewing_keys #9).
const EXAMPLE_KEY =
  'uview1qtdjghnl06nh4tuypvextrazr9uxes52h64wgh7xkwpf5ahvugkaevdswnryh83fwevdwr905f9gqgm7vx70q7p8grl6cj99zmhjmn7phge5qmp97fy04544kcey9m48yyrdqakl86azp44jmweyn9yy70qhjp0rdyq0j34umhahesy6tsu78syu2s92gwcgexkk53qktsk4cuk85maezc0xqrx2ky779mgx047206wnq9vs4jvquf6z79v4d86x0hn2gfj3pe7nhusw5n4ryq3u4urs2k9d0y4lnhxzrdvhsgext5vc26fgt7zpr67vgdn9rlgnv9mkcnnj8pcxe70z4ktvef7mfp235frwavsp49pf0gcz0yxjhdgw3tf9l2eq6pm3vch44xtu3nsdwr6nfuus7887r2hdfrsny40sjx74cc5k500x009q0gv222af5plg7acngnc96apy696q3fyr34zgk6lfey0948tkrkn7cyr6v5e8';

const INPUT_CLASS = [
  'w-full bg-zinc-50 dark:bg-[#0f1720] border border-zinc-200 dark:border-[#243040]',
  'focus:border-brand focus:ring-2 focus:ring-brand/15',
  'rounded-xl px-4 py-3.5 text-[12px] leading-5 font-mono outline-none transition-all duration-200 resize-none break-all',
  'field-sizing-content min-h-[6.5rem] max-h-96',
  'text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-[#5a6a7e]',
].join(' ');

const LABEL_CLASS =
  'block text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-[#5a6a7e] mb-1.5 ml-1';

const BADGE_CLASS =
  'text-[10px] font-bold uppercase tracking-wider bg-brand/10 border border-brand/15 text-brand dark:text-brand-soft px-2.5 py-1 rounded';

export default function ViewingKeyInspector() {
  const [open, setOpen] = useState(true);
  const openButton = useRef<HTMLButtonElement>(null);

  // The tool can open straight into the modal (a deep link), so there may be
  // no opener to return focus to: always land on the Open button instead.
  useEffect(() => {
    if (!open) openButton.current?.focus();
  }, [open]);

  return (
    <div className="w-full space-y-4">
      <div className="rounded-xl bg-brand/5 border border-brand/10 px-5 py-4">
        <p className="text-sm text-zinc-500 dark:text-[#7a8a9e] leading-relaxed">
          <span className="font-bold text-brand dark:text-brand-soft">Viewing keys</span> let an auditor,
          accountant or block explorer see your shielded transactions without being able to spend. Paste one
          to check which pools it covers and exactly what it reveals before you share it.
        </p>
        <p className="text-xs text-zinc-400 dark:text-[#5a6a7e] mt-2 font-mono">
          Supports: uview / uivk (ZIP 316) · uvf / uvi (ZIP 316 rev 2) · zxviews (ZIP 32)
        </p>
      </div>

      <button
        ref={openButton}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-linear-to-r from-brand to-brand-hover shadow-md hover:shadow-lg hover:brightness-110 active:scale-[0.98] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
      >
        <KeyRound aria-hidden="true" className="h-4 w-4" />
        Open the inspector
      </button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        label="Viewing Key Inspector"
        className="sm:max-w-2xl max-sm:p-5 [&>button]:absolute [&>button]:top-5 [&>button]:right-6 dark:bg-slate-900 dark:text-slate-200 dark:shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.1)] dark:[&>button]:text-slate-400 dark:[&>button:hover]:text-white"
      >
        <div className="mb-4 pr-8">
          <span className="inline-block text-[11px] font-medium uppercase tracking-[0.1em] text-brand dark:text-brand-soft bg-brand/10 border border-brand/30 px-2 py-1 rounded mb-2">
            ZIP-316
          </span>
          <h3 className="m-0 text-lg font-semibold text-slate-900 dark:text-white leading-tight">
            Viewing Key Inspector
          </h3>
        </div>
        {/* Internal scroll: the dialog never grows past the viewport, and a key
            with no break points wraps instead of widening anything. */}
        <div className="max-h-[calc(100dvh-14rem)] overflow-y-auto overflow-x-hidden overscroll-contain [overflow-wrap:anywhere] -mx-1 px-1 pb-1">
          <Inspector />
        </div>
      </Modal>
    </div>
  );
}

function Inspector() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<KeyInspection | null>(null);
  const [error, setError] = useState<{ message: string; danger: boolean } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setResult(null);
      setError(null);
      if (!input.trim()) return;
      try {
        setResult(inspectViewingKey(input));
      } catch (err: unknown) {
        setError({
          message: err instanceof Error ? err.message : 'Failed to decode key',
          danger: err instanceof ViewingKeyError && err.danger,
        });
      }
    }, 200);
    return () => clearTimeout(t);
  }, [input]);

  return (
    <div className="w-full space-y-4">
      <div>
        <div className="flex items-end justify-between">
          <label htmlFor="vk-input" className={LABEL_CLASS}>
            Viewing Key
          </label>
          <button
            onClick={() => setInput(input ? '' : EXAMPLE_KEY)}
            className="mb-1.5 mr-1 text-[11px] font-semibold text-zinc-400 dark:text-[#5a6a7e] hover:text-brand transition-colors"
          >
            {input ? 'Clear' : 'Try an example'}
          </button>
        </div>
        <textarea
          id="vk-input"
          rows={4}
          spellCheck={false}
          autoComplete="off"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste a viewing key (uview1, uivk1, uvf1, uvi1, zxviews1...)"
          className={INPUT_CLASS}
        />
        <p className="mt-1.5 ml-1 text-[11px] text-zinc-400 dark:text-[#4a5a6e]">
          Decoded in your browser. The key is never sent anywhere.
        </p>
      </div>

      {error && (
        <div
          className={`rounded-xl px-4 py-3 border ${
            error.danger ? 'bg-red-500/10 border-red-500/40' : 'bg-red-500/5 border-red-500/15'
          }`}
        >
          <p className={`text-[13px] text-red-600 dark:text-red-400 ${error.danger ? 'font-bold' : 'font-medium'}`}>
            {error.danger && '⚠ '}
            {error.message}
          </p>
          {error.danger && (
            <p className="mt-1 text-[12px] text-zinc-500 dark:text-[#5a6a7e]">
              Clear this field. If you shared it anywhere, move your funds to a new wallet.
            </p>
          )}
        </div>
      )}

      {!input && (
        <p className="ml-1 text-xs text-zinc-400 dark:text-[#5a6a7e] font-mono">
          Supports: uview / uivk (ZIP 316) · uvf / uvi (ZIP 316 rev 2) · zxviews (ZIP 32)
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap gap-2 ml-1">
            <span className={BADGE_CLASS}>{result.label}</span>
            <span className={BADGE_CLASS}>{result.network}</span>
            {result.revision !== undefined && <span className={BADGE_CLASS}>ZIP 316 rev {result.revision}</span>}
            {result.zip32 && (
              <span className={BADGE_CLASS}>
                ZIP 32 depth {result.zip32.depth} · index {result.zip32.childIndex}
                {result.zip32.hardened ? "'" : ''}
              </span>
            )}
          </div>

          <div
            className={`rounded-xl px-4 py-3 border ${
              result.kind === 'uivk' ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-amber-500/5 border-amber-500/15'
            }`}
          >
            <p
              className={`text-[13px] font-medium ${result.kind === 'uivk' ? 'text-emerald-800 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}
            >
              {result.summary}
            </p>
          </div>

          <div className="space-y-2.5">
            {result.components.map((c) => {
              const meta = ITEM_META[String(c.typecode)] ?? { icon: '•', accent: '#64748b', text: 'text-[#64748b]' };
              return (
                <div
                  key={String(c.typecode)}
                  className="flex items-start gap-3 px-4 py-3 rounded-xl border bg-zinc-50 dark:bg-[#111b27] border-zinc-200 dark:border-[#1e2d3d] hover:border-zinc-300 dark:hover:border-[#2d3e50] transition-all duration-200"
                >
                  <span
                    className={`flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-base ${meta.text}`}
                    style={{ backgroundColor: `${meta.accent}12` }}
                  >
                    {meta.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className={`text-[13px] font-semibold ${meta.text}`}>
                        {c.name}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400 dark:text-[#3d4e60]">
                        {c.typecode === null ? 'ZIP 32' : `typecode 0x${c.typecode.toString(16).padStart(2, '0')}`} ·{' '}
                        {c.length} bytes
                      </span>
                    </div>
                    <p className="text-[12px] text-zinc-500 dark:text-[#7a8a9e] leading-relaxed mt-0.5">{c.sees}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
