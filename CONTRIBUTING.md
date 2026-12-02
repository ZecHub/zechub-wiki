# Contributing to ZecHub Wiki

> ZecHub helps people learn about Zcash

If you're reading this page, we're really excited that you're considering contributing! Any contribution you make will be reflected on [zechub.wiki](https://zechub.wiki/) :sparkles:

<!-- TODO: We need to have a CoC -->
<!-- Read our [Code of Conduct](/CODE_OF_CONDUCT.md) to keep our community approachable and respectable. -->

## New contributors

To get an overview of ZecHub Wiki, read the [README](/README.md).

Translating the wiki or working on multilingual support? See the
[translation guide](/docs/translation-guide.md) — it explains the translation
workflow and how to add a language without reading the whole codebase.

### Editing wallet directory features

The directory reads the `- Features:` line from each entry in
[Wallets.md](https://github.com/ZecHub/zechub/blob/main/site/Using_Zcash/Wallets.md).
Separate labels with ` | `, for example `- Features: Pool Transfer | Payment Request`.

- Reuse the existing filter label when a wallet supports the same feature. To accept an older spelling, add it alongside its display label in [walletFeatureLinks.ts](src/lib/walletFeatureLinks.ts). The parser uses that label for the filter, card and dictionary lookup.
- For a new feature, add its explanation under `wallets.filterInfo.items.Features` in [the English dictionary](dictionaries/en.json). When the wiki has a relevant article, add its path to `featureLinks` in the same TypeScript file. Other feature pills link to the wallet's own site when available.
- Run `yarn test --runInBand parseMarkdown walletFeatureLinks walletList` to check the parser, resource links and directory filters.

## Join the conversation

First, join the conversation in the [Zcash Discord](https://discord.gg/zcash). There's a ZecHub channel ( 💭┊zechub ) where we chat about all things ZecHub :smile:

## Bounty

If you're familiar with Next.js, we offer paid bounty for ZecHub Wiki through ZEC Bounties. Go to [here](https://bounties.zechub.wiki/) to find or create a bounty. Be sure 
to read the [documentation](https://bounties.zechub.wiki/docs) and verify your profile settings. Also set your UA.

## Issues

### Create a new issue

If you spot a problem with ZecHub Wiki app, [search if an issue already exists](https://github.com/zechub/zechub-wiki/issues). If a related issue doesn't exist, you can open a new issue using a relevant [issue form](https://github.com/zechub/zechub-wiki/issues/new/choose).

### Solve an issue

Scan through our [existing issues](https://github.com/zechub/zechub-wiki/issues) to find one that interests you. You can narrow down the search using `labels` as filters. As a general rule, we don’t assign issues to anyone. If you find an issue to work on, you are welcome to open a PR with a fix.

## Make Changes

1. Fork the repository.

- Using GitHub Desktop:

  - [Getting started with GitHub Desktop](https://docs.github.com/en/desktop/installing-and-configuring-github-desktop/getting-started-with-github-desktop) will guide you through setting up Desktop.
  - Once Desktop is set up, you can use it to [fork the repo](https://docs.github.com/en/desktop/contributing-and-collaborating-using-github-desktop/cloning-and-forking-repositories-from-github-desktop)!

- Using the command line:
  - [Fork the repo](https://docs.github.com/en/github/getting-started-with-github/fork-a-repo#fork-an-example-repository) so that you can make your changes without affecting the original project until you're ready to merge them.

2. Create a working branch and start with your changes!

### Commit your update

We recommend following [conventional commits](https://www.conventionalcommits.org/en/v1.0.0/#summary) for commit title and messages. Commit the changes once you are happy with them.

Don't forget to self-review to speed up the review process :zap:

## Pull Request

When you're finished with the changes, [create a pull request](https://github.com/zechub/zechub-wiki/pulls), also known as a PR. You can include your unified address (UA) in the PR so we can send you a tip!

## License

This project is licensed under the MIT License. By submitting a pull request, you agree to license your contribution under the terms of the [MIT License](/LICENSE).

### To Finish

Please do not hesitate to get started contributing to one of the industry's most respected protocols. This is a great way to get involved with Zcash. If you have any questions about contributing, please let us know on [Discord](#join-the-conversation).

Thanks!
