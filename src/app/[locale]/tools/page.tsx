import { Wrench } from 'lucide-react'
import type { Metadata } from 'next'
import { genMetadata, getBanner } from '@/lib/helpers'
import { buildAlternatesAllLocales } from '@/lib/localeCoverage'
import { routing } from '@/i18n/routing'
import ToolTabs from './ToolTabs'
import { getDictionary } from '@/lib/getDictionary'
import type { ToolsPageMessages } from './tool-messages'

// Which tool is open comes from `?tool=`, so this page can't be prerendered as
// one static document — rendering per request is what lets a shared link land
// on the right tool instead of flipping to it after hydration.
export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const localePrefix =
    locale && locale !== routing.defaultLocale ? `/${locale}` : ''

  const base = genMetadata({
    title: 'Zcash Developer Tools | ZecHub',
    description:
      'ZEC/Zats converter, ZIP-321 payment request builder with Get Paid mode, address and raw transaction decoders, shielded memo decryptor, viewing key inspector, ZIP-317 fee calculator, and zcashd to Z3 RPC migration lookup.',
    url: `https://zechub.wiki${localePrefix}/tools`,
    image: getBanner('tools') || '/content-banners/bannertech.jpg',
    locale,
    alternates: buildAlternatesAllLocales('/tools', locale),
  })

  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      title: 'Zcash Developer Tools',
      description:
        'Convert ZEC ↔ Zats, build ZIP-321 payment links in Advanced or Get Paid mode, decode Zcash addresses and transactions, and look up Z3 RPC migrations.',
    },
  }
}

export default async function ToolsPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const [localizedDictionary, englishDictionary] = await Promise.all([
    getDictionary(locale),
    getDictionary('en'),
  ])
  const englishMessages = (englishDictionary as { toolsPage?: ToolsPageMessages }).toolsPage
  const messages =
    (localizedDictionary as { toolsPage?: ToolsPageMessages }).toolsPage ??
    englishMessages

  if (!messages) {
    throw new Error('The tools page messages are missing from the English dictionary.')
  }

  return (
    <div className="relative mx-auto w-full max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-14 lg:px-8">
      <header className="mb-8 max-w-2xl">
        <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-brand/40 bg-brand/10 text-brand dark:text-brand-soft">
          <Wrench aria-hidden="true" className="h-5 w-5" />
        </div>
        <h1 className="mb-3 text-3xl font-semibold text-slate-900 md:text-4xl dark:text-white">
          Zcash Tools
        </h1>
        <p className="m-0 text-base leading-7 text-slate-600 dark:text-slate-300">
          Convert ZEC, build ZIP-321 payment requests in Advanced or Get Paid mode, decode addresses and transactions, decrypt shielded memos, inspect viewing keys, estimate fees, look up block times, check shielded deposits, migrate zcashd RPCs to the Z3 stack, claim testnet ZEC, and follow Crosslink.
        </p>
      </header>
      <ToolTabs messages={messages} locale={locale} />
    </div>
  )
}
