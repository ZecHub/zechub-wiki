<a href="https://github.com/zechub/zechub/edit/main/site/Start_Here/Zcash_Monetary_Policy.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>

# Zcash Monetary Policy

## What are the economics of Zcash?

Zcash has a fixed maximum supply of 21 million ZEC. New coins enter circulation only as block rewards, and the reward halves on a fixed schedule until the supply is exhausted. Inflation falls with every halving, in the same way as Bitcoin's. Halvings happen about every four years: the ones so far were in 2020 and 2024, and the next is expected in 2028.

A [block](https://zcash.readthedocs.io/en/latest/rtd_pages/glossary.html#:~:text=Block,mempool%20in%20an%20unconfirmed%20state.) is a batch of transactions added to the chain by a miner, who is paid the block reward plus a share of the transaction fees.

## What changed with NU7

| | Before NU7 | Since NU7 |
|--|--|--|
| Time between blocks | 75 seconds | 25 seconds |
| Blocks per day | 1,152 | 3,456 |
| Reward per block | 1.5625 ZEC | 0.52083333 ZEC |
| New ZEC per day | about 1,800 | about 1,800 |
| Transaction fees | All paid to the miner | 40% to the miner, 60% removed from circulation |

Blocks come three times as often, so each one pays a third of the old reward. Halvings still happen about every four years of real time, because the number of blocks between them was tripled to 5,040,000 ([ZIP 218](https://zips.z.cash/zip-0218)). Rounding down makes the total slightly smaller than before: the effective cap ends up about 0.68 ZEC under 21 million.

### Fees and the Network Sustainability Mechanism

[ZIP 235](https://zips.z.cash/zip-0235) removes 60% of the fees in each block from circulation. The Network Sustainability Mechanism ([ZIP 237](https://zips.z.cash/zip-0237)) keeps a running balance of the removed value and adds a small fraction of it to each block reward once reissuance begins. That start is set far ahead, at block 8,939,664, so it does not affect issuance today. The aim is to keep long-run issuance tied to the halving schedule instead of letting removed fees disappear.

## Where the block reward goes

| Share | Recipient |
|--|--|
| 80% | Miners |
| 8% | Zcash Community Grants (ZCG) |
| 12% | Coinholder-Controlled Fund |

The two funding streams run until the third halving ([ZIP 214](https://zips.z.cash/zip-0214), [ZIP 1016](https://zips.z.cash/zip-1016)). Before November 2024 the original development fund took 20% under [ZIP 1014](https://zips.z.cash/zip-1014), split between three organizations. See [Zcash Development Fund](/start-here/development-fund) for how the fund is used.

## Resources

[ZIP 259: Network Upgrade 7](https://zips.z.cash/zip-0259)

[ZIP 218: 25-second block target spacing](https://zips.z.cash/zip-0218)

[ZIP 237: Network Sustainability Mechanism](https://zips.z.cash/zip-0237)

[What are the economics of Zcash?](https://z.cash/support/faq/)
