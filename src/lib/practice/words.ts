/**
 * The words on the practice paper. None of them is in the BIP 39 list, so no
 * wallet accepts them and they can't be anybody's real words. They stay in
 * English in every language, as in most real wallets.
 */
export const PRACTICE_WORDS = [
  "pebble", "teapot", "lantern", "kettle", "daisy", "tulip",
  "waffle", "pocket", "acorn", "bucket", "snail", "pancake",
  "biscuit", "beetle", "puffin", "yogurt", "otter", "gecko",
  "igloo", "kayak", "cello", "flute", "harp", "rooster",
] as const;
