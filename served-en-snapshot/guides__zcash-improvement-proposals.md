<a href="https://github.com/zechub/zechub/edit/main/site/guides/Zcash_Improvement_Proposals.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>

# Zcash Improvement Proposals

<img width="672" height="378" alt="1" src="/content-images/fbce4a28-585b-4caa-b306-4cf06bcb5977-0b61791008.webp" />



# What is ZIP
A Zcash Improvement Proposal (ZIP) is a design document providing information to the Zcash community, or describing a new feature for Zcash or its processes or environment. The ZIP should provide a concise technical specification of the feature and a rationale for the feature.

We intend ZIPs to be the primary mechanism for proposing new features, for collecting community input on an issue, and for documenting the design decisions that have gone into Zcash. The Owner(s) of the ZIP (usually the authors(s)) are responsible for building consensus within the community and documenting dissenting opinions.

Because the ZIPs are maintained as text files in a versioned repository, their revision history is the historical record of the feature proposal.

-> [zips.z.cash](https://zips.z.cash)


## ZIP Editors

For every ZIP that comes in, it must undergo the review process. ZIP editors are tasked with ensuring the format and content of any ZIP adequately describes terms, rationale and technical changes made. 

The current list of ZIP editors is published on [zips.z.cash](https://zips.z.cash).

## Notable Current ZIPs

A ZIP's status changes over time, so treat the index as the source of truth.

> Draft: [Transparent Zcash Extensions](https://zips.z.cash/zip-0222)

> Draft: [Transfer and Burn of Zcash Shielded Assets](https://zips.z.cash/zip-0226)

> Draft: [Issuance of Zcash Shielded Assets](https://zips.z.cash/zip-0227)

> Withdrawn: [Withdrawn Version 6 Transaction Format](https://zips.z.cash/zip-0230) — obsoleted by ZIP 229, which now defines transaction version 6. See the NU6.3 list below.

> Draft: [Transaction Identifier Digests & Signature Validation for Transparent Zcash Extensions](https://zips.z.cash/zip-0245)

> Draft: [Standardized Memo Field Format](https://zips.z.cash/zip-0302)

> Draft: [Sapling Address Signatures](https://zips.z.cash/zip-0304)

> Draft: [Light Client Protocol for Payment Detection](https://zips.z.cash/zip-0307)

> Draft: [Security Properties of Sapling Viewing Keys](https://zips.z.cash/zip-0310)

> Active: [Defining an Address Type to which funds can only be sent from Transparent Addresses](https://zips.z.cash/zip-0320)

> Draft: [Wallet.dat format](https://zips.z.cash/zip-0400)

## NU6.3 (Ironwood) ZIPs

NU6.3 is described in ZIP 258, together with the additional ZIPs listed here. The full candidate set is published on the [ZIP index](https://zips.z.cash/#nu6-3-candidate-zips).

> Final: [Deployment of the NU6.3 Network Upgrade](https://zips.z.cash/zip-0258)

> Draft: [Version 6 Transaction Format](https://zips.z.cash/zip-0229)

> Draft: [Orchard to Ironwood Migration](https://zips.z.cash/zip-0318)

> Draft: [NU6.3 Consequences for Wallets](https://zips.z.cash/zip-0326)

> Proposed: [Ironwood Quantum Recoverability](https://zips.z.cash/zip-2005)

> Reserved: [Restricting Transfers into the Orchard Pool](https://zips.z.cash/zip-2006)

Three earlier ZIPs are also updated for NU6.3: [ZIP 209](https://zips.z.cash/zip-0209), [ZIP 213](https://zips.z.cash/zip-0213) and [ZIP 317](https://zips.z.cash/zip-0317).

## ZIP Reader

[zipreader](https://zipreader.org/) is an unofficial explorer for Zcash Improvement Proposals. It provides rendered ZIPs, open pull requests, implementation references, and network upgrade timelines.

## NU7 ZIPs

NU7 is deployed by [ZIP 259](https://zips.z.cash/zip-0259). It lists these ZIPs:

- [ZIP 207](https://zips.z.cash/zip-0207) revision 2: funding streams
- [ZIP 214](https://zips.z.cash/zip-0214) revision 3: consensus rules for a Zcash Development Fund
- [ZIP 218](https://zips.z.cash/zip-0218): 25-second block target spacing
- [ZIP 235](https://zips.z.cash/zip-0235): removes 60% of transaction fees from circulation
- [ZIP 237](https://zips.z.cash/zip-0237): Network Sustainability Mechanism
- [ZIP 2003](https://zips.z.cash/zip-2003): disallows version 4 transactions
- [ZIP 2008](https://zips.z.cash/zip-2008): updates the address list of the Zcash Community Grants funding stream

ZIP 259 states that NU7 does not deploy ZIP 233 or ZIP 234, and it does not list ZIP 226 or ZIP 227, so [Zcash Shielded Assets](/zcash-tech/zcash-shielded-assets) are not part of it. See [Network Upgrades](/start-here/network-upgrades) for the activation block.
