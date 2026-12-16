---
title: "Number of array elements"
---

## What to do

Frequency and band tables in firmware get extended often, and you do not want to update the element count by hand. In
the header `count.h`, define a macro `COUNT_OF(a)` — the number of elements of the array `a`, computed with `sizeof`.
The macro must give the right result anywhere in an expression.

## What is given

A hidden program includes `count.h`, has two tables

```c
static const int freq[] = { 5740, 5760, 5780, 5800, 5820, 5840, 5860, 5880 };
static const char *band[] = { "A", "B", "E", "F", "R" };
```

and first prints `COUNT_OF(freq)` and `COUNT_OF(band)`. Then for every number k it picks the elements round-robin:

```c
printf("%d %s\n", freq[k % COUNT_OF(freq)], band[k % COUNT_OF(band)]);
```

You do not read anything from the keyboard.

## Input

The hidden program reads the first line — the number of values q (1 ≤ q ≤ 100), then q lines with one integer k from
0 to 10⁶ each.

## Output

The first line is the sizes of both tables separated by a space. Then, for every k, a frequency and a band name.

## Example explained

`freq` has 8 elements and `band` 5, so the first line is `8 5`. For k = 9: 9 % 8 = 1 gives frequency 5760, 9 % 5 = 4
gives band `R`.

## Edge cases

Arrays of different types: 4-byte `int` values and pointers to strings. Without parentheses around the whole macro,
`k % COUNT_OF(freq)` becomes `k % sizeof(freq) / sizeof(freq[0])` — a different number.
