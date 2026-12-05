# Analysis — Fastest Prefix Finder in Node 22

Program: `main.ts` (Node 22). Reads the single `/input` UTF-8 file, writes `/output/<id>.out`: the winning prefix (≥8 code points, largest line count; ties → longer, then smaller in code point order) + LF + count + LF; `"\n0\n"` when no prefix qualifies.

## Algorithm
- Split lines on LF bytes (LF never occurs inside a multi-byte UTF-8 sequence). Hand-written UTF-8 decoder to code point arrays (ASCII fast path; 2/3/4-byte sequences handled); keep lines with ≥8 code points.
- Sort lines in code point order, compute adjacent LCP lengths, sweep with a monotonic stack over maximal windows; track best by (count desc, length desc, code-point asc). Winning code points re-encoded to UTF-8 in 4096-code-point chunks (avoids spread stack overflow on long prefixes).
- Complexity is dominated by the sort; the stack sweep is linear in total code points, which suits the hidden set's long near-identical lines (LCP windows stay wide without quadratic rescans).

## Correctness (Quad QC §21)
- CHECK: all 5 kit examples PASS (ex1-brief, ex2-brief, ex3-brief, ex4-practice, ex5-practice-long).
- RECHECK: fuzz vs brute-force Python reference: 0 failures / 60 trials, covering astral-plane characters, tabs/spaces inside prefixes, whole-line prefixes, ties, empty/short lines, and the no-shared-prefix case.
- CROSSCHECK: adversarial shapes — near-identical long lines (hidden set's stress shape), prefixes equal to whole lines, tie-breaking on all three keys exercised in fuzz.
- FINAL CHECK: repo pushed clean at HEAD; bundle + kit check recorded in submit record; usage rows attached by coordinator at submit. Entry fee pending account-owner scope (pay_entry_fee).

## Models
Builder sonnet-5.5 (Infinall :18102). Coordinator: Muse Spark.
