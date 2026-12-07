<a href="https://github.com/zechub/zechub/edit/main/site/Using_Zcash/Payment_Processors.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>

# Zcash Payment Processors

Eight ways to accept ZEC as a merchant, compared side by side. Each was checked against the provider's own site and API on **29 July 2026**. Support for privacy coins changes often, so confirm on the provider's site before you integrate.

## Which one to pick

For the most privacy and control, use **BTCPay Server**, a self-hosted **CipherPay**, or **Zcash Payment Service** if you can add a little code to your site. All three are shielded, open source, and hold no funds for you.

For taking payments in a shop rather than online, use **Flexa**.

For a hosted gateway where transparent payments are acceptable, use **NOWPayments**. **Plisio** has suspended payments (see the dated notice in its entry below), so don't pick it for now.

One caveat worth repeating: a transparent-only processor publishes every payment amount and address on the blockchain. And with any hosted non-custodial processor you hand over your viewing key, so the company can see your payments even though it cannot spend them. Self-hosting is the only way to avoid that.

**ZGo service warning, 29 July 2026.** The ZGo backend at api.zgo.cash returned HTTP 503 on every endpoint while this page was being checked. The project is not abandoned and its maintainer was active in the community this month, but confirm the service is running before you rely on it.

## Compare the options

[[processors:W3sibmFtZSI6IkNpcGhlclBheSIsImhyZWYiOiJodHRwczovL3d3dy5jaXBoZXJwYXkuYXBwIiwiYW5jaG9yIjoiY2lwaGVycGF5Iiwic3RhdHVzIjoic2hpZWxkZWQiLCJzdGF0dXNMYWJlbCI6IlNoaWVsZGVkIFpFQyIsInJvd3MiOltbIkN1c3RvZHkiLCJOb24tY3VzdG9kaWFsIl0sWyJTaGllbGRlZCBaRUMiLCJZZXMsIE9yY2hhcmQgdmlhIFVuaWZpZWQgQWRkcmVzc2VzIl0sWyJTZWxmLWhvc3QiLCJZZXMsIG9wZW4gc291cmNlIl0sWyJNZXJjaGFudCBmZWUiLCIxJSBwZXIgcGF5bWVudCwgZnJlZSBpZiBzZWxmLWhvc3RlZCJdLFsiUmVnaW9ucyAvIEtZQyIsIk5vIEtZQywgcmVnaW9ucyBub3Qgc3RhdGVkIl1dLCJ2ZXJpZmllZCI6IjIwMjYtMDctMjkiLCJsb2dvIjoiL2NvbnRlbnQtaW1hZ2VzL2NpcGhlcnBheS1tYXJrLnBuZyIsImluaXRpYWwiOiJDIn0seyJuYW1lIjoiQlRDUGF5IFNlcnZlciIsImhyZWYiOiJodHRwczovL2dpdGh1Yi5jb20vYnRjcGF5LXpjYXNoL2J0Y3BheXNlcnZlci16Y2FzaC1wbHVnaW4iLCJhbmNob3IiOiJidGNwYXktc2VydmVyIiwic3RhdHVzIjoic2hpZWxkZWQiLCJzdGF0dXNMYWJlbCI6IlNoaWVsZGVkIFpFQyIsInJvd3MiOltbIkN1c3RvZHkiLCJOb24tY3VzdG9kaWFsLCB2aWV3IGtleSBvbmx5Il0sWyJTaGllbGRlZCBaRUMiLCJZZXMsIHNoaWVsZGVkIG9ubHkgKFNhcGxpbmcsIE9yY2hhcmQsIFVBKSJdLFsiU2VsZi1ob3N0IiwiWWVzLCBvcGVuIHNvdXJjZSJdLFsiTWVyY2hhbnQgZmVlIiwiTm9uZSwgeW91IHBheSBuZXR3b3JrIGZlZXMgb25seSJdLFsiUmVnaW9ucyAvIEtZQyIsIkdsb2JhbCwgbm8gS1lDIl1dLCJ2ZXJpZmllZCI6IjIwMjYtMDctMjkiLCJsb2dvIjoiL2NvbnRlbnQtaW1hZ2VzL2J0Y3BheS1tYXJrLnBuZyIsImluaXRpYWwiOiJCIn0seyJuYW1lIjoiWmNhc2ggUGF5bWVudCBTZXJ2aWNlIiwiaHJlZiI6Imh0dHBzOi8vZ2l0aHViLmNvbS9uZXJkY2FzaC96Y2FzaC1wYXltZW50LXNlcnZpY2UiLCJhbmNob3IiOiJ6Y2FzaC1wYXltZW50LXNlcnZpY2UiLCJzdGF0dXMiOiJzaGllbGRlZCIsInN0YXR1c0xhYmVsIjoiU2hpZWxkZWQgWkVDIiwicm93cyI6W1siQ3VzdG9keSIsIk5vbi1jdXN0b2RpYWwsIGluY29taW5nIHZpZXcga2V5IG9ubHkiXSxbIlNoaWVsZGVkIFpFQyIsIlllcywgc2hpZWxkZWQgb25seSAoU2FwbGluZyBhbmQgT3JjaGFyZCkiXSxbIlNlbGYtaG9zdCIsIlllcywgc2VsZi1ob3N0ZWQgb25seSwgb3BlbiBzb3VyY2UiXSxbIk1lcmNoYW50IGZlZSIsIk5vbmUsIHlvdSBwYXkgbmV0d29yayBmZWVzIG9ubHkiXSxbIlJlZ2lvbnMgLyBLWUMiLCJObyBhY2NvdW50LCBubyBLWUMiXV0sInZlcmlmaWVkIjoiMjAyNi0xMS0wMSIsImxvZ28iOiIiLCJpbml0aWFsIjoiWiJ9LHsibmFtZSI6IlpHbyIsImhyZWYiOiJodHRwczovL3pnby5jYXNoLyIsImFuY2hvciI6InpnbyIsInN0YXR1cyI6InNoaWVsZGVkIiwic3RhdHVzTGFiZWwiOiJTaGllbGRlZCBaRUMiLCJyb3dzIjpbWyJDdXN0b2R5IiwiTm9uLWN1c3RvZGlhbCJdLFsiU2hpZWxkZWQgWkVDIiwiWWVzLCBTYXBsaW5nIGFuZCBPcmNoYXJkIl0sWyJTZWxmLWhvc3QiLCJObywgaG9zdGVkIHNlcnZpY2UiXSxbIk1lcmNoYW50IGZlZSIsIlByZXBhaWQgc2Vzc2lvbiwgcHJpY2Ugbm90IHB1Ymxpc2hlZCJdLFsiUmVnaW9ucyAvIEtZQyIsIk5vIEtZQyBzdGF0ZWQsIHJlZ2lvbnMgbm90IHN0YXRlZCJdXSwidmVyaWZpZWQiOiIyMDI2LTA3LTI5IiwibG9nbyI6Ii9jb250ZW50LWltYWdlcy96Z28tcHJwMi00OTc2NzkwMzliLndlYnAiLCJpbml0aWFsIjoiWiJ9LHsibmFtZSI6IkZsZXhhIiwiaHJlZiI6Imh0dHBzOi8vZmxleGEuY28vIiwiYW5jaG9yIjoiZmxleGEiLCJzdGF0dXMiOiJ1bmNsZWFyIiwic3RhdHVzTGFiZWwiOiJTaGllbGRlZCB1bmNsZWFyIiwicm93cyI6W1siQ3VzdG9keSIsIkN1c3RvbWVyIHNlbGYtY3VzdG9keSwgbWVyY2hhbnQgc2V0dGxlcyBpbiBmaWF0Il0sWyJTaGllbGRlZCBaRUMiLCJDdXN0b21lciBzcGVuZHMgc2hpZWxkZWQsIHJlY2VpdmluZyBzaWRlIG5vdCBkb2N1bWVudGVkIl0sWyJTZWxmLWhvc3QiLCJObyJdLFsiTWVyY2hhbnQgZmVlIiwiMSUgcGVyIHBheW1lbnQiXSxbIlJlZ2lvbnMgLyBLWUMiLCJVUyBhbmQgMzcgU0VQQSBjb3VudHJpZXMsIFpFQyBpbiBFVSB1bmNvbmZpcm1lZCJdXSwidmVyaWZpZWQiOiIyMDI2LTA3LTI5IiwibG9nbyI6Ii9jb250ZW50LWltYWdlcy9mbGV4YS1tYXJrLnBuZyIsImluaXRpYWwiOiJGIn0seyJuYW1lIjoiTk9XUGF5bWVudHMiLCJocmVmIjoiaHR0cHM6Ly9ub3dwYXltZW50cy5pby9zdXBwb3J0ZWQtY29pbnMvemNhc2gtcGF5bWVudHMiLCJhbmNob3IiOiJub3dwYXltZW50cyIsInN0YXR1cyI6InRyYW5zcGFyZW50Iiwic3RhdHVzTGFiZWwiOiJUcmFuc3BhcmVudCBvbmx5Iiwicm93cyI6W1siQ3VzdG9keSIsIk5vbi1jdXN0b2RpYWwgYnkgZGVmYXVsdCJdLFsiU2hpZWxkZWQgWkVDIiwiTm8sIHRyYW5zcGFyZW50IGFkZHJlc3Mgb25seSJdLFsiU2VsZi1ob3N0IiwiTm8iXSxbIk1lcmNoYW50IGZlZSIsIjAuNSUsIG9yIDElIHdpdGggY29udmVyc2lvbiJdLFsiUmVnaW9ucyAvIEtZQyIsIkdsb2JhbCBleGNlcHQgd2hlcmUgcHJvaGliaXRlZCwgbm8gS1lDIHRvIHN0YXJ0Il1dLCJ2ZXJpZmllZCI6IjIwMjYtMDctMjkiLCJsb2dvIjoiIiwiaW5pdGlhbCI6Ik4ifSx7Im5hbWUiOiJQbGlzaW8g4oCUIHBheW1lbnRzIHN1c3BlbmRlZCIsImhyZWYiOiJodHRwczovL3BsaXNpby5uZXQvIiwiYW5jaG9yIjoicGxpc2lvLXBheW1lbnRzLXN1c3BlbmRlZCIsInN0YXR1cyI6InVuY2xlYXIiLCJzdGF0dXNMYWJlbCI6IlNoaWVsZGVkIHVuY2xlYXIiLCJyb3dzIjpbWyJDdXN0b2R5IiwiQ3VzdG9kaWFsLCBkZXNwaXRlIG1hcmtldGluZyJdLFsiU2hpZWxkZWQgWkVDIiwiTm90IGRvY3VtZW50ZWQiXSxbIlNlbGYtaG9zdCIsIk5vIl0sWyJNZXJjaGFudCBmZWUiLCIwLjUlIEFQSSwgMS41JSB3aGl0ZSBsYWJlbCJdLFsiUmVnaW9ucyAvIEtZQyIsIk5vIEtZQyB0byByZWNlaXZlIl1dLCJ2ZXJpZmllZCI6IjIwMjYtMDctMjkiLCJsb2dvIjoiIiwiaW5pdGlhbCI6IlAifSx7Im5hbWUiOiJCaW5hbmNlIFBheSIsImhyZWYiOiJodHRwczovL3BheS5iaW5hbmNlLmNvbS9lbiIsImFuY2hvciI6ImJpbmFuY2UtcGF5Iiwic3RhdHVzIjoidHJhbnNwYXJlbnQiLCJzdGF0dXNMYWJlbCI6IlRyYW5zcGFyZW50IG9ubHkiLCJyb3dzIjpbWyJDdXN0b2R5IiwiQ3VzdG9kaWFsLCBvZmYtY2hhaW4iXSxbIlNoaWVsZGVkIFpFQyIsIk5vLCBzaGllbGRlZCBkZXBvc2l0cyByZWplY3RlZCJdLFsiU2VsZi1ob3N0IiwiTm8iXSxbIk1lcmNoYW50IGZlZSIsIkZyZWUgd2FsbGV0IHRvIHdhbGxldCwgMC44JSBwYXlvdXRzIl0sWyJSZWdpb25zIC8gS1lDIiwiR2VvLXJlc3RyaWN0ZWQsIFpFQyBkZWxpc3RlZCBpbiBGUiwgRVMsIElULCBQTCJdXSwidmVyaWZpZWQiOiIyMDI2LTA3LTI5IiwibG9nbyI6Ii9jb250ZW50LWltYWdlcy9iaW5hbmNlcGF5LW1hcmsucG5nIiwiaW5pdGlhbCI6IkIifV0=]]

### How to read the cards

- **Custody** is whether the processor holds your ZEC. Non-custodial means it goes to a wallet you control.
- **Shielded ZEC** is whether you can be paid into the shielded pool. Transparent only means the amount and addresses are public on the blockchain.
- **Self-host** is whether you can run the software yourself, with no company in the middle.
- **Merchant fee** excludes Zcash network fees, which someone pays in every case.

Where a provider does not publish something, the entry says "not stated" or "not documented" rather than guessing. That is not the same as "no".

## [CipherPay](https://www.cipherpay.app)

*Accept Zcash in minutes, Non-custodial, Zero buyer data, No middleman.*

You give CipherPay a view-only key, so payments go straight to your own wallet and it never holds funds. It uses a fresh address for every invoice.

Orchard only. There is no Sapling or transparent support, even though the repository README mentions Sapling.

It costs 1% per payment, and nothing at all if you run it yourself. The whole thing is open source, as a Rust binary with SQLite or as a Docker image. There is no KYC, and buyers do not need an account.

Integrations cover Shopify, WooCommerce, a REST API, hosted checkout, payment links, and in-person QR.

Two things to weigh. It launched in February 2026 and has no published security audit. And on the hosted tier the operator holds your viewing key, so it can see your payments. Self-hosting removes that. Shielded payments are also final, so a refund needs the buyer to give you an address.

**Last verified:** 2026-07-29

## [BTCPay Server](https://github.com/btcpay-zcash/btcpayserver-zcash-plugin)

*BTCPay Server is an open-source, self-hosted cryptocurrency payment processor.*

The strongest option on custody. Its wallet backend is view-only and holds no seed or secret key, so even a compromised server cannot spend your money.

Shielded only, covering Sapling, Orchard and Unified Addresses. There is no transparent fallback, so do not plan around one.

To install it you need the btcpay-zcash Docker fork on the feat/zec branch, plus a viewing key exported from a wallet such as Zkool or Zingo. By default it talks to a remote lightwalletd, or you can run Zebra and lightwalletd yourself.

One limitation to know about: the plugin uses a single Zcash wallet for every store on an instance, so do not run it on a shared server. Per-store wallets are being worked on.

There is no fee to the software itself. You pay Zcash network fees and whatever your hosting costs.

**Last verified:** 2026-07-29

## [Zcash Payment Service](https://github.com/nerdcash/zcash-payment-service)

*A free, self-hosted Zcash payment processor for online merchants, run as a Docker container or embedded as a Rust crate.*

A free, open-source (MIT) processor built by Andrew Arnott, who already uses it for real payments in his own app.

It only ever holds an incoming viewing key (a UIVK). It can see payments arrive but cannot spend them, so even a compromised server cannot move your funds. The key stays on your own server, so no company sees your payments either.

Every checkout gets a fresh unified address with Sapling and Orchard receivers and no transparent one. Payments go straight to your own wallet.

There is no fee, no account and no usage meter. You pay Zcash network fees and your hosting.

It is self-hosted only: one Docker container, or a Rust crate inside an app you already run. It reads the chain from a lightwalletd server you choose, so you do not need a full node.

Setting it up takes code, not a plugin. Your site asks the service for a payment address and QR code at checkout, and the service tells your site when the money arrives through signed webhooks. There is an npm client for JavaScript and TypeScript backends, and an open-source [demo store](https://github.com/nerdcash/zcash-payment-demo-store) to copy from. There is no Shopify or WooCommerce plugin, so you need control of your site's code, or a developer who has it.

Things to weigh. It is new: the repository started in June 2026, the npm client is at version 0.1, there are no tagged releases yet, and there is no published security audit. Its API has no login of its own, so keep it on a private network and never open it to the internet. And as with any shielded payment, a refund needs the buyer to give you an address.

**Last verified:** 2026-11-01

## [ZGo](https://zgo.cash/)

*ZGo is an electronic payment platform that goes directly from your customer to you, with no third parties involved.*

A till you run in a browser, so a laptop, tablet or phone becomes the checkout. There is also a WooCommerce plugin and a REST API. It was built by Vergara Technologies and funded by Zcash Community Grants, including the move from zcashd to Zebra.

Funds go from the customer straight to your wallet, with nobody in between.

Shielded, covering Sapling and Orchard through Unified Addresses, and it follows ZIP 321. No current source says it handles transparent addresses, so this page no longer claims that it does.

You cannot really self-host it. ZGo runs the Zcash infrastructure for you and publishes no deployment guide. The source is public on the maintainer's own Git server, though the GitLab copy people usually find is a stale 2022 mirror.

It is not free either. ZGo sells prepaid sessions and needs a Pro session for WooCommerce, but the pricing page is currently unreachable, so no figure is quoted here.

**Last verified:** 2026-07-29

## [Flexa](https://flexa.co/)

*Flexa is a payments network that lets customers spend digital assets, including Zcash, at retail locations from a self-custody wallet.*

Flexa is not a checkout gateway, so it is not a swap for the others here. The customer opens a Flexa-enabled wallet such as Zodl, shows a one-time code, and the shop scans it. There is no ZEC invoice and no e-commerce plugin.

The customer keeps their own coins until the moment they pay. You as the merchant never receive ZEC. Flexa settles with you in the currency you choose, so the crypto side is handled by them.

Flexa's own announcement describes the Zcash integration as paying with shielded ZEC. What address type Flexa receives to is not published anywhere.

The fee is 1% per payment, with conversion and custody included at no extra cost.

It works in the United States and, since July 2026, in 37 SEPA countries and territories. Whether ZEC in particular can be spent in Europe is not stated.

**Last verified:** 2026-07-29

## [NOWPayments](https://nowpayments.io/supported-coins/zcash-payments)

*NOWPayments is a crypto payment gateway that enables merchants to accept Zcash payments and donations easily.*

No shielded support. Their documentation tells you to set a transparent address for Zcash, and ZEC is the only coin they single out that way. Every payment you receive is public on the blockchain.

Non-custodial by default. Their FAQ says they do not store funds and never hold private keys. There is an optional custody balance, so check your account settings if you need to be sure.

Fees are 0.5% for a straight payment, or 1% for multi-currency, fixed-rate, or "fee paid by user" payments, with network fees on top.

Available globally except where the law prohibits it. You do not need KYC to start accepting crypto, only to withdraw fiat.

**Last verified:** 2026-07-29

## [Plisio](https://plisio.net/)

*Plisio is a cryptocurrency payment gateway that has listed Zcash support. Payment processing is currently suspended; see the dated notice above.*

> **Payments suspended — checked 12 November 2026.** Plisio's [homepage](https://plisio.net/) says incoming and outgoing payments are temporarily suspended while restoration work is underway. Check with the provider before sending funds. Its Zcash-specific page currently returns 404; this does not establish that ZEC has been delisted. The fee, custody and address-support details below were last reviewed on 29 July 2026 and have not been reverified.

Treat it as custodial. Plisio's marketing calls it non-custodial, but its own help pages describe balances held on the platform, cold storage and a withdrawal process. The non-custodial claim could not be confirmed.

Plisio never says which Zcash address types it uses, so assume transparent until someone confirms otherwise.

The wallet is free, the gateway and API cost 0.5%, and White Label is 1.5%. White Label is a rebrand of their hosted service, not self-hosting.

You do not need KYC to receive payments, and no list of restricted countries is published.

**Last verified:** 2026-07-29

## [Binance Pay](https://pay.binance.com/en)

*Binance Pay is a cryptocurrency payment platform that supports Zcash payments.*

Binance turns away ZEC sent from shielded addresses. That rejection is the reason TEX addresses were created.

It is fully custodial. Payments move off-chain between Binance Pay wallets, and you need a verified Binance account.

Wallet-to-wallet transfers are free, merchant payouts cost 0.8% capped at 5 USD, and Mini Program merchants pay 1%.

Check availability where you are before depending on it. Binance Pay is not offered in some countries and industries, ZEC has been delisted for users in France, Spain, Italy and Poland since 2023, and service in the EEA has been disrupted under MiCA.

**Last verified:** 2026-07-29

## No longer accepting ZEC

Both of these were listed here before. Each provider's own live currency list was checked on 29 July 2026 and Zcash is gone from both.

**CoinPayments** does not list ZEC in its v2 coin list, its legacy list, or its live currencies API, and its Zcash article now redirects to the homepage.

**CoinGate** does not list ZEC on its supported currencies page or in its public API. No delisting was announced, so the reason and date are unknown.

If either brings Zcash back, add it again with a fresh verified date.

## Keeping this page accurate

Privacy coin support moves around, so this page is only as good as its last check. When you review it:

1. Check the provider's own currency list or API. Third-party lists were out of date for both of the processors removed above.
2. Check which Zcash address types are supported. "Supports Zcash" usually means transparent addresses only.
3. Update the verified date in the table and in that provider's section.
