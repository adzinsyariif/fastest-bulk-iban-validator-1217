# Fastest Bulk IBAN Validator

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/adzinsyariif/fastest-bulk-iban-validator-1217/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/adzinsyariif/fastest-bulk-iban-validator-1217/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

A bulk IBAN checksum validator in plain Node.js (standard library only),
built for the make.fun bounty above: least CPU time over ~1 million lines
wins.

`main.ts` reads the single `/input/<id>.in` file and writes one answer per
line to `/output/<id>.out`: spaces are stripped, letters upper-cased, and
each line answers `CC VALID`, `CC INVALID`, or `XX INVALID` when its first
two characters are not both ASCII letters. A line is valid when it is
15–34 characters, matches `^[A-Z]{2}\d{2}[A-Z0-9]+$`, and its ISO 13616
mod-97 checksum (first four characters moved to the end, letters worth
10–35) is 1.

How it stays fast:

- One pass over the raw input bytes — no decoding, no regular
  expressions, no per-line strings or allocations.
- A 256-entry byte table classifies digits and letters (either case);
  bytes ≥ 128 and punctuation like `[`, `{`, `@`, `` ` `` never classify
  as letters, so non-ASCII letters fail exactly as they should.
- The checksum remainder is folded in as characters arrive and reduced
  mod 97 whenever it passes 10⁷, keeping every intermediate a small
  integer — no BigInt anywhere. The four head characters are folded in
  at end of line via `body * 10^6 + head`, with `10^6 mod 97 = 27`.
- A line whose answer is already decided (bad leading letters, a pattern
  break, or length past 34) is skipped with a native newline search.
- Answers are written byte-by-byte into a preallocated buffer that only
  grows if a run of tiny lines outgrows it.

Verified byte-for-byte against the kit's three public examples
(including the ~95,000-line practice test) and against an independent
oracle on crafted edge cases plus 60,000 fuzz lines.
