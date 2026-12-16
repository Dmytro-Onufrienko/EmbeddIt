---
title: "Set bits"
---

## What to do

Write a function `count_ones` — the number of one bits in a number. Time is O(log x): proportional to the number of
binary digits of the number.

## What is given

```c
int count_ones(uint32_t x);
```

A hidden program reads the numbers, calls your function for each and prints the results. You do not read anything
from the keyboard.

## Input

The hidden program reads the first line — the count of numbers q (1 ≤ q ≤ 100), then q lines with one number x each
(0 ≤ x ≤ 4294967295).

## Output

For every number — a line with the number of one bits.

## Example explained

0 has no ones. 7 = `111₂` — three ones. 1024 = 2¹⁰ — one one.

## Edge cases

The largest number 4294967295 (32 ones) and 2147483648 — only the top bit. Shifting a signed number treats the top
bit differently.
