---
title: "A safe MAX"
---

## What to do

In the header `max.h` define a macro `MAX(a, b)` — the larger of two values — that gives the right result inside any
expression, not only as a call on its own.

## What is given

A hidden program includes `max.h` and for every pair `a b` prints four expressions:

```c
printf("%d %d %d %d\n", MAX(a, b) * 2, 10 - MAX(a, b), MAX(a & 1, b & 1), -MAX(a, b));
```

You do not read anything from the keyboard.

## Input

The hidden program reads the first line — the number of pairs q (1 ≤ q ≤ 100), then q lines of two integers a and b
(from −10⁶ to 10⁶).

## Output

For every pair — a line of four numbers separated by spaces.

## Example explained

The pair is `3 7`, the larger is 7: `7 * 2 = 14`, `10 - 7 = 3`; `3 & 1` and `7 & 1` are both 1, so the third
number is 1; the last is −7. Without parentheses the substitution would change the order of operations in each of
these expressions.

## Edge cases

Negative numbers and equal a and b.
