---
title: "Common period"
---

## What to do

One sensor is polled every a milliseconds, another every b. After how many milliseconds do both polls first coincide
again? This is the least common multiple (LCM) of a and b. Write the function `lcm`; you will also need a helper GCD
function.

## What is given

```c
long long lcm(int a, int b);
```

The hidden program reads the queries, calls `lcm` for each and prints the result. You do not need to read anything
from the keyboard — write the function `lcm` (and, if you like, your own helper functions in the same file).

## Input

The function receives two integers a and b (1 ≤ a, b ≤ 1 000 000 000). The hidden program reads the number of queries
q (1 ≤ q ≤ 100 000), then q lines `a b`.

## Output

The function returns LCM(a, b) = a / GCD(a, b) · b. The program prints every result on its own line.

## Example explained

For 4 and 6: GCD = 2, LCM = 4 / 2 · 6 = 12 — the polls coincide every 12 ms. For 7 and 5 GCD = 1, LCM = 35. For 10 and
10 it is 10.

## Edge cases

The hidden tests include one number dividing the other, a = 1, and two large coprime numbers: their LCM is about 10¹⁸
and does not fit in an `int`.
