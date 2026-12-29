import { Searcher } from "@/types";

/**
 * Questions people ask, and the section of an article that answers each. They
 * stand among the articles in the English search. The aliases are other words
 * people ask with, their order doesn't matter. One entry per section.
 */
export const commonQuestions: Searcher[] = [
  // The basics
  {
    name: "What is Zcash?",
    desc: "The short explanation.",
    url: "/start-here/what-is-zec-and-zcash#what-is-zcash",
    aliases: ["explain in simple words for beginners, open source privacy coin"],
  },
  {
    name: "I'm new to Zcash. Where do I start?",
    desc: "The way to your first private payment, step by step.",
    url: "/start-here/new-user-guide#the-path-at-a-glance",
    aliases: ["begin, get started, beginner, newbie"],
  },
  {
    name: "What's the difference between Zcash and Bitcoin?",
    desc: "What they have in common, and what sets Zcash apart.",
    url: "/start-here/what-is-zec-and-zcash#what-is-zec",
    aliases: ["btc vs versus, same as, like, different, fork"],
  },
  {
    name: "What's the difference between Zcash and Monero?",
    desc: "Zero-knowledge proofs compared with decoys.",
    url: "/guides/zero-knowledge-vs-decoys#advantages-of-zk-over-decoy-based-systems",
    aliases: ["xmr vs versus, better, different"],
  },
  {
    name: "What can I use ZEC for?",
    desc: "Payments, savings and private messages.",
    url: "/start-here/zec-use-cases#payments",
    aliases: ["used, use case, useful, purpose"],
  },
  {
    name: "Who created Zcash?",
    desc: "The company that launched it, year by year.",
    url: "/zcash-organizations/electric-coin-company#timeline",
    aliases: ["founder founders founded, invented, started, made, launched, history"],
  },
  {
    name: "Who builds Zcash today?",
    desc: "The organizations behind it, and what each one does.",
    url: "/start-here/how-zcash-is-organized#who-builds-zcash-now",
    aliases: ["company behind, team, developers, controls, owns, runs"],
  },
  {
    name: "When did Zcash launch?",
    desc: "The first day of the network, and its first shielded pool.",
    url: "/zcash-tech/sprout#tldr",
    aliases: ["created, founded, started, released, begin, year, old"],
  },
  {
    name: "Is Zcash centralized? Does it have a backdoor?",
    desc: "Common misconceptions, and the answers.",
    url: "/glossary-and-faqs/faq#a-few-common-misconceptions",
    aliases: ["centralised, decentralized decentralised, criminals, myths"],
  },

  // Privacy
  {
    name: "Is Zcash really private?",
    desc: "What it encrypts, and what it doesn't hide.",
    url: "/glossary-and-faqs/faq#is-zcash-really-private",
    aliases: ["anonymous, untraceable, confidential, privacy"],
  },
  {
    name: "Who can see my balance and my payments?",
    desc: "It depends on the address you pay to, and on who gets a key.",
    url: "/start-here/who-can-see-your-zcash-payment#the-one-thing-to-understand-first",
    aliases: [
      "people see how much money, coins, funds, amount, transactions",
      "trace traced traceable, track tracked, police, government, spy",
    ],
  },
  {
    name: "What's the difference between a z-address and a t-address?",
    desc: "Shielded and transparent side by side.",
    url: "/start-here/what-is-zec-and-zcash#shielded-and-transparent",
    aliases: ["zaddr taddr, z-addr t-addr, addresses, types, kinds"],
  },
  {
    name: "What does shielded mean?",
    desc: "How the network checks a payment without seeing it.",
    url: "/start-here/shielded-zcash-explained-simply#what-shielded-means",
    aliases: ["shielding, explained"],
  },
  {
    name: "What is a viewing key for?",
    desc: "How to show payments without giving away your ZEC.",
    url: "/zcash-tech/viewing-keys#why-use-a-viewing-key",
    aliases: ["use, good, need"],
  },
  {
    name: "Can I share my viewing key?",
    desc: "What somebody can read with it, and why you can't take it back.",
    url: "/start-here/who-can-see-your-zcash-payment#the-part-beginners-miss",
    aliases: ["give, send, show, revoke, safe"],
  },
  {
    name: "How do I hide my IP address?",
    desc: "Tor for your wallet and for block explorers.",
    url: "/privacy-tools/tor-and-i2p#what-you-can-still-do-today",
    aliases: ["use tor, location, vpn, wallet server, see"],
  },
  {
    name: "Is Zcash safe from quantum computers?",
    desc: "The short answer, and what it depends on.",
    url: "/zcash-tech/is-zcash-post-quantum#short-answer",
    aliases: ["resistant, proof, post-quantum, attack, future"],
  },

  // Keeping ZEC safe
  {
    name: "What if I lose my phone or my seed phrase?",
    desc: "Lost, broken, or seen by somebody: what to do in each case.",
    url: "/start-here/self-custody-explained-simply#if-something-goes-wrong",
    aliases: [
      "lost, losing, broke, died, device, computer, laptop, forgot, recovery, words, backup, without, no, access",
      "stolen, stole, hacked, leaked, compromised, copied, someone, somebody, got, saw, typed, entered",
    ],
  },
  {
    name: "How do I keep my seed phrase safe?",
    desc: "Where to write it down, and why nobody else needs it.",
    url: "/zero-to-zero-knowledge/mnemonic-seed-phrases#handling-a-seed-phrase-safely",
    aliases: [
      "back up, backup, wallet, recovery, 12 24 words, store, save, photo, screenshot, cloud, password manager",
      "share, give, send, tell, type, enter, support asks, asked, asking",
    ],
  },
  {
    name: "Somebody offers to recover my wallet. Is it a scam?",
    desc: "What to know before you let anybody help.",
    url: "/using-zcash/recovering-funds#professional-recovery-when-you-do-not-have-the-seed",
    aliases: ["someone, offering, help, service, telegram, discord, message, dm, support, fake"],
  },
  {
    name: "How do I store ZEC safely?",
    desc: "The basics of holding your own coins.",
    url: "/start-here/self-custody-explained-simply#tldr",
    aliases: ["safest way, place, keep, hold, custody"],
  },
  {
    name: "Can I keep shielded ZEC on a hardware wallet?",
    desc: "Ledger, Trezor and Keystone compared.",
    url: "/start-here/self-custody-explained-simply#which-shielded-wallets-work-with-hardware",
    aliases: ["which, support, use, work, best, cold storage, offline, safepal"],
  },
  {
    name: "How do I check that my wallet app is genuine?",
    desc: "App stores, Android files and hardware wallets.",
    url: "/guides/verifying-zcash-releases#mobile-and-hardware-wallets",
    aliases: ["verify, download, fake, real, official, signature"],
  },

  // Wallets
  {
    name: "Which wallet should I choose?",
    desc: "What to look for, and every wallet by device.",
    url: "/using-zcash/wallets#tldr",
    aliases: ["best, good, recommended, support, shielded, use, pick, iphone ios, android, windows, mac, linux, desktop, mobile, phone, app"],
  },
  {
    name: "Which wallet is good for beginners?",
    desc: "How to set up your first shielded wallet.",
    url: "/start-here/new-user-guide#set-up-a-wallet",
    aliases: ["beginner, newbie, easy, easiest, simple, create, make, setup"],
  },
  {
    name: "Where can I download Zodl, formerly Zashi?",
    desc: "The wallet behind the new name.",
    url: "/zcash-organizations/ZODL#the-zodl-wallet",
    aliases: ["install, app, get, renamed, rebranded, called, happened, gone, still, use"],
  },
  {
    name: "Why does my wallet show a balance of zero?",
    desc: "It may not have looked far enough back. Check the birthday height.",
    url: "/using-zcash/wallet-birthday-height#faq",
    aliases: ["0, empty, missing, gone, disappeared, not showing, funds, coins, restored, restoring"],
  },
  {
    name: "How do I open an old Zcash wallet?",
    desc: "Where to begin with an old seed phrase, wallet file or key.",
    url: "/using-zcash/recovering-funds#start-with-what-you-have",
    aliases: ["recover, restore, get my coins, funds, access, 2016 2017 2018"],
  },
  {
    name: "How do I import a private key?",
    desc: "Wallet files and single spending keys.",
    url: "/using-zcash/recovering-funds#wallet-files-and-standalone-keys",
    aliases: ["spending, secret, sapling, keys, found, only"],
  },
  {
    name: "YWallet doesn't work any more. What now?",
    desc: "It's no longer maintained. What to use instead.",
    url: "/using-zcash/recovering-funds#ywallet-is-no-longer-maintained",
    aliases: ["still, safe, send, stuck, dead, replacement"],
  },
  {
    name: "How do I recover a Zecwallet Lite or Nighthawk wallet?",
    desc: "Why other wallets can miss funds, and which tool finds them.",
    url: "/using-zcash/recovering-funds#zecwallet-lite-and-legacy-wallet-recovery-with-argos",
    aliases: ["restore, old seed, gone"],
  },
  {
    name: "How do I move my zcashd wallet to Zallet?",
    desc: "What to do with your wallet.dat.",
    url: "/glossary-and-faqs/faq#how-do-i-move-my-zcashd-wallet-to-zallet",
    aliases: ["open old wallet dat file, migrate"],
  },

  // Payments
  {
    name: "How do I send a private payment?",
    desc: "Paying from one shielded address to another, step by step.",
    url: "/using-zcash/transactions#sending-a-shielded-payment",
    aliases: ["make, privately, anonymous, anonymously, shielded, transaction, money"],
  },
  {
    name: "How do I send a message with a payment?",
    desc: "What people use memos for.",
    url: "/using-zcash/memos#sending-a-message",
    aliases: ["private, memo, text, note, chat"],
  },
  {
    name: "How long can a memo be?",
    desc: "What fits in one, and what doesn't.",
    url: "/using-zcash/memos#what-fits-in-a-memo",
    aliases: ["big, size, characters, bytes, limit, maximum"],
  },
  {
    name: "How much does it cost to send ZEC?",
    desc: "The network fee, and how it's worked out.",
    url: "/using-zcash/transactions#which-marginal-fee-applies",
    aliases: ["fee fees, transfer, transaction, cheap, cheapest, expensive, high, low, minimum"],
  },
  {
    name: "How long does a payment take?",
    desc: "The wait for the first confirmation.",
    url: "/research/what-25-second-blocks-actually-change#why-change-the-block-time",
    aliases: ["fast, quick, quickly, transaction, transfer, arrive, speed, minutes, seconds, block time"],
  },
  {
    name: "My transaction is stuck. Should I send it again?",
    desc: "When to wait, and when it's safe to try again.",
    url: "/using-zcash/transactions#when-not-to-resend",
    aliases: ["still pending, unconfirmed, payment, slow, resend, transfer"],
  },
  {
    name: "What does it mean when a transaction has expired?",
    desc: "Pending, expired and dropped payments explained.",
    url: "/using-zcash/transactions#pending-expired-dropped-and-reorged",
    aliases: ["expiry, payment, failed"],
  },
  {
    name: "How many confirmations does a payment need?",
    desc: "When a payment is final.",
    url: "/using-zcash/transactions#troubleshooting-stuck-transactions",
    aliases: ["transaction, confirmed, wait"],
  },

  {
    name: "How do I pay somebody who doesn't take ZEC?",
    desc: "With CrossPay in Zodl. You pay in ZEC, they get another coin.",
    url: "/zcash-use-cases/pay-for-ai-with-shielded-zec#route-2-services-that-do-not-take-zec",
    aliases: ["someone, accept, other coins, swap, convert, usdc, usdt, stablecoin, dollars"],
  },
  {
    name: "What is a zatoshi?",
    desc: "The smallest unit. 100 million of them make one ZEC.",
    url: "/using-zcash/transactions#zcash-fees",
    aliases: ["zat zats zatoshis, decimals, convert, how many"],
  },

  // Getting and spending ZEC
  {
    name: "How do I buy ZEC?",
    desc: "Exchanges, swap services and other ways.",
    url: "/start-here/new-user-guide#buy-zec",
    aliases: ["get my first, purchase, where, credit card, bank"],
  },
  {
    name: "Can I get ZEC without showing an ID?",
    desc: "Swap services that work without an account.",
    url: "/using-zcash/buying-zec#swap-services-and-decentralized-exchanges",
    aliases: ["no kyc, buy, swap, convert, exchange, bitcoin btc, eth, identity, passport, verification, anonymously"],
  },
  {
    name: "How do I move ZEC from an exchange to my wallet?",
    desc: "Which address to use, and why to start small.",
    url: "/start-here/new-user-guide#withdraw-zec-to-your-wallet",
    aliases: ["withdraw, withdrawal, transfer, own, binance, coinbase, kraken, gemini"],
  },
  {
    name: "How do I shield my ZEC?",
    desc: "From a transparent address to a shielded one.",
    url: "/start-here/shielded-zcash-explained-simply#how-to-get-your-zec-shielded",
    aliases: ["coins, funds, exchange, support shielded withdrawals, deposits, have to"],
  },
  {
    name: "How do I send shielded ZEC to an exchange?",
    desc: "What a TEX address does, and who asks for one.",
    url: "/using-zcash/transparent-exchange-addresses#tldr",
    aliases: ["binance, coinbase, kraken, gemini, deposit, sell, cash out, unshield, transparent, before, have to"],
  },
  {
    name: "Where can I spend ZEC?",
    desc: "Online services and small businesses.",
    url: "/using-zcash/spend-zcash/top-10-places-to-spend-zec#online-worldwide",
    aliases: ["pay with, buy things, stores, accept"],
  },
  {
    name: "How can my shop accept ZEC?",
    desc: "A guide for online shops and small businesses.",
    url: "/zcash-use-cases/accept-payments-as-a-merchant#how-to-take-payments",
    aliases: ["store, business, merchant, payments, take, receive"],
  },
  {
    name: "How do I show my payments to an accountant?",
    desc: "A key that can read, but not spend.",
    url: "/zcash-use-cases/keeping-records-with-shielded-zec#share-with-your-accountant-using-a-viewing-key",
    aliases: ["tax taxes, advisor, report, accounting, transactions, records, export, prove"],
  },

  // Supply, mining and staking
  {
    name: "How many ZEC will ever exist?",
    desc: "The maximum supply, and how much is new each day.",
    url: "/start-here/zcash-monetary-policy#tldr",
    aliases: ["much, total, max, limit, cap, fixed, coins, there, created per block, every day, inflation"],
  },
  {
    name: "When is the next halving?",
    desc: "The block and the expected date.",
    url: "/start-here/zcash-monetary-policy#when-the-next-halving-happens",
    aliases: ["halvening, countdown, last, until"],
  },
  {
    name: "Who gets the block rewards?",
    desc: "How they are split between miners and development.",
    url: "/start-here/development-fund#tldr",
    aliases: ["dev fund, money, percent percentage, 8% 12% 20%, community grants, zcg, subsidy, still, where, go"],
  },
  {
    name: "Can I mine Zcash at home?",
    desc: "Which hardware makes sense, and what else you need.",
    url: "/using-zcash/zcash-mining-guide#tldr",
    aliases: ["mining, miner, start, gpu, cpu, asic, laptop, pc, computer, phone"],
  },
  {
    name: "Can I stake ZEC?",
    desc: "Where the plans for proof of stake stand.",
    url: "/zcash-tech/crosslink-protocol#where-crosslink-stands",
    aliases: ["staking, staked, pos, validator, earn, interest"],
  },
  {
    name: "Is Zcash proof of work?",
    desc: "The mining algorithm it uses.",
    url: "/zcash-tech/equihash#tldr",
    aliases: ["pow, consensus"],
  },

  // The network and the people
  {
    name: "Do I have to update my wallet for a network upgrade?",
    desc: "What changes for you, and what stays the same.",
    url: "/start-here/network-upgrades#how-a-network-upgrade-works",
    aliases: ["hard fork, new version, nu7 nu8, need, app, do anything, funds, addresses"],
  },
  {
    name: "I have ZEC in Sapling. Do I have to move it?",
    desc: "What is proposed, and who it affects.",
    url: "/using-zcash/moving-out-of-sapling#tldr",
    aliases: ["old address addresses, pool, still use, safe, working, close closed, pause paused, frozen"],
  },
  {
    name: "Can I leave my ZEC in Orchard?",
    desc: "What still works in the old pool.",
    url: "/zcash-tech/ironwood#can-i-leave-my-zec-in-orchard",
    aliases: ["still use, safe, closed, move, address, happened"],
  },
  {
    name: "Can I still spend ZEC from Sprout?",
    desc: "What happened to the oldest pool in 2026.",
    url: "/zcash-tech/sprout#what-happened-to-sprout-in-2026",
    aliases: ["address, coins, funds, balance, move, withdraw, old"],
  },
  {
    name: "What is the newest shielded pool?",
    desc: "All pools, from the first to the latest.",
    url: "/using-zcash/shielded-pools#tldr",
    aliases: ["latest, pools, many"],
  },
  {
    name: "zcashd stopped working. What do I run now?",
    desc: "The three programs that replace it.",
    url: "/glossary-and-faqs/faq#zcashd-stopped-working-what-do-i-run-now",
    aliases: ["happened, install, set up, download, node, replacement, deprecated"],
  },
  {
    name: "How do I get testnet coins?",
    desc: "Free TAZ for testing, from a faucet.",
    url: "/using-zcash/testnet#what-are-faucets",
    aliases: ["faucets, test, zec, where"],
  },
  {
    name: "How do I run my own node?",
    desc: "Which program to install, and what a node is good for.",
    url: "/zcash-tech/full-nodes#tldr",
    aliases: ["full, home, start, set up, zebra, zakura"],
  },
  {
    name: "How big is the blockchain?",
    desc: "The disk space a full node needs.",
    url: "/zcash-tech/zebra-full-node#disk-requirements",
    aliases: ["large, size, gb, storage, node, zebra"],
  },
  {
    name: "What is a ZIP?",
    desc: "How changes to Zcash are proposed.",
    url: "/guides/zcash-improvement-proposals#what-is-zip",
    aliases: ["zips, improvement proposal"],
  },
  {
    name: "What happened to the ECC team?",
    desc: "January 2026, and what came after.",
    url: "/zcash-organizations/electric-coin-company#the-january-2026-departure",
    aliases: ["electric coin company, quit, left, leave, resigned, gone"],
  },
  {
    name: "Where can I talk to the Zcash community?",
    desc: "The forum, Discord, Telegram and more.",
    url: "/zcash-community/community-links#where-you-can-find-community-members",
    aliases: ["discord telegram, chat, join, group, contact, ask, help, people, twitter, matrix"],
  },
  {
    name: "How do I vote with my ZEC?",
    desc: "Which ZEC counts, and why it isn't locked.",
    url: "/zcash-tech/shielded-coinholder-voting#eligibility-and-the-snapshot",
    aliases: ["voting, votes, poll, coinholder, governance, snapshot, register"],
  },
  {
    name: "How do I apply for a grant?",
    desc: "Where to go with new work, and with finished work.",
    url: "/start-here/development-fund#how-to-get-funded",
    aliases: ["grants, funding, funded, get, money, project, zcg, proposal"],
  },
  {
    name: "Can I get paid for helping ZecHub?",
    desc: "Open tasks, and what they pay.",
    url: "/contribute/help-build-zechub#earn-zec-for-your-work",
    aliases: ["earn, money, bounty bounties, write writing, translate translating, contribute, work"],
  },
];
