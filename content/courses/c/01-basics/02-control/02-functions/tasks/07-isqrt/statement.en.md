---
title: "Integer square root"
---

## What to do

The distance to a target from GPS coordinates is √(dx² + dy²). Cheap microcontrollers (Cortex-M0) have no
floating-point unit: `sqrt` is emulated in software, slowly and with rounding. Write a function that returns ⌊√x⌋ —
the largest integer r with r² ≤ x — without `double` or `<math.h>`.

## What is given

```c
unsigned long long isqrt(unsigned long long x);
```

The hidden program reads the queries, calls `isqrt` for each and prints the result.

## Input

0 ≤ x ≤ 18446744073709551615 (the largest `unsigned long long`). The hidden program reads the number of queries q
(1 ≤ q ≤ 100 000), then q numbers x.

## Output

The function returns ⌊√x⌋.

## Example explained

√17 ≈ 4.12, so the answer is 4 (4² = 16 ≤ 17, 5² = 25 > 17). For 16 the answer is exactly 4.

## Edge cases

0 and 1, perfect squares and numbers one below them, the largest `unsigned long long` (answer 4294967295). The
naive `(unsigned long long)sqrt((double)x)` is wrong here: a `double` keeps only ~16 significant digits.
