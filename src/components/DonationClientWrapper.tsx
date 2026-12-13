'use client';

import { useState } from 'react';
import DonationComp from '@/components/Donation/Donation';
import ZcashUAZArt from './ZcashUAZArt';

type DonationVersion = 'v0' | 'v1';

const DonationClientWrapper = () => {
  const [version, setVersion] = useState<DonationVersion>('v1');

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(20,125,246,0.08),transparent_34rem)]">
      <div className="mx-auto max-w-4xl px-4 pt-8 text-center sm:px-6 sm:pt-12">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">Support ZecHub</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">Help keep independent Zcash education open to everyone.</p>
      </div>

      <div className="flex justify-center px-4 pb-5 pt-6 sm:pb-7">
        <div
          className="flex w-full max-w-[320px] rounded-2xl border border-brand/20 bg-white/70 p-1 shadow-sm backdrop-blur dark:bg-slate-950/60"
          role="tablist"
          aria-label="Donation format"
        >
          {(['v0', 'v1'] as const).map((v) => {
            const isActive = version === v;
            return (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={isActive}
                id={`donation-version-${v}`}
                onClick={() => setVersion(v)}
                className={`
                  flex-1 relative py-2.5 sm:py-3 rounded-lg text-sm font-semibold
                  transition-all duration-200 ease-out cursor-pointer
                  ${isActive
                    ? 'bg-brand text-on-brand shadow-md shadow-brand/20'
                    : 'text-slate-500 dark:text-slate-400 hover:text-brand dark:hover:text-brand-soft'
                  }
                `}
              >
                {v}
              </button>
            );
          })}
        </div>
      </div>

      {version === 'v0' ? <ZcashUAZArt /> : <DonationComp />}
    </div>
  );
};

export default DonationClientWrapper;
