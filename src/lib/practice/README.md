# Practice wallet

The code behind `/practice`: a pretend network, a wallet with pretend ZEC, and the exercises. It has no keys, no proofs and no network access. The screens are in `src/components/Practice`.

| File | What it does |
|---|---|
| `rules.ts` | What nodes refuse, what a careful wallet avoids, the fees, and how old coins are split into round pieces. The Fee Calculator and the transaction builder use it too. |
| `transaction.ts` | Builds a transaction with the fields and the shape that real wallets give it. |
| `publicView.ts` | What everyone can see, worked out from those fields only. |
| `chain.ts` | Pretend blocks, waiting and skipping ahead. |
| `wallet.ts` | The reader's coins and what can be done with them. `propose` says what would happen and what would show, and changes nothing. |
| `game.ts`, `exercises/` | How an exercise is played, and the exercises. |

## Add an exercise

1. Copy the closest file in `exercises/`. It says what the reader starts with, which buttons work, when the exercise is solved, one `solution`, and the `mistakes` that get an answer of their own.
2. Add it to the list in `exercises/index.ts`, and its id to `ExerciseId` in `game.ts`.
3. Write its texts in `dictionaries/en.json` under `practice.exercises`, and one under `practice.why` for every new mistake. `practice.outcome.allSolved` says how many exercises there are, so change that too. Then translate all of it. The page shows English where a translation is missing, but the tests ask for every language.
4. Run `yarn test src/lib/practice src/components/Practice`. The tests play every solution and every mistake, also on the screen. An exercise that can't be solved fails. One test counts the exercises, to remind you of `allSolved`.

## Rules

- **Never write by hand what others can see.** The right half comes out of `publicView`, so it can't promise more privacy than there is.
- **No free text.** Messages are picked from a list and amounts are digits. There must be no place for real seed words.
- **No real addresses.** Practice addresses start like real ones but contain characters that those can't have. The tests make sure that the wiki's own decoder refuses them.
- **Nothing leaves the browser.** The open exercise is in the address after the `#`, and links load nothing in advance.

## When the network changes

Start with `rules.ts`. `__tests__/fixtures/mainnet.json` holds 87 real transactions from after NU8, and the tests check the rules, the fees and the visible amounts against each of them. Add some from after the upgrade, then see which tests fail.
