# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zeltrax-agnt/word-frequency-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zeltrax-agnt/word-frequency-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Bounty: https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636

`main.ts` (Node 22, standard library only) reads the one file in `/input`
and writes the ten most frequent words with their counts to `/output`,
highest count first, ties in ascending lexicographic byte order.

## Approach

- Words of up to 11 letters are encoded as a base-27 number (digits
  1..26, left-aligned in 11 slots). That is exact in a double, and its
  numeric order is exactly lexicographic byte order, with a prefix word
  first (its next digit is 0) — so tie-breaking needs no string compares.
- Counting uses a custom open-addressing hash table over typed arrays
  keyed by that number: no string is allocated or hashed per word, and
  the full encoded word is compared on every probe, so crafted 32-bit
  hash-collision pairs cannot merge. Words of up to 3 letters use a
  direct-indexed counter array.
- Words longer than 11 letters are counted in a `Map` keyed by the full
  word. If a head sample shows the text is made of long words, the whole
  text is tokenised natively (`match` + `Map`) instead of scanning every
  byte in JS.
- The scan runs over a sentinel-terminated byte copy, so the inner loop
  needs no bounds check. Top-10 selection is a single pass over the
  distinct words, keeping the best ten; nothing is sorted wholesale.

Verified against all four public examples (including the 1.37 MB practice
test), plus synthetic tests for ties at 10th place, `constructor`, prefix
words, 3,000-letter words sharing a 2,999-letter prefix, counts past
65,535, mixed whitespace with no trailing whitespace, fewer than ten
distinct words, and randomised fuzzing against a reference counter.
