---
title: "Minimum and maximum in one call"
---

## What to do

The function must return two results — the minimum and the maximum of an array. `return` gives back only one value, so
both are written through output pointer parameters in one pass.

## What is given

```c
void min_max(const int *a, int n, int *lo, int *hi);
```

A hidden program reads the array, calls `min_max(a, n, &lo, &hi)` and prints `lo hi`. You do not read anything from the
keyboard.

## Input

The function gets an array `a` of n integers (1 ≤ n ≤ 1 000 000), each from −10⁹ to 10⁹, and two addresses for the
results. The hidden program reads n on the first line and n numbers separated by spaces on the second.

## Output

The function writes the smallest element to `*lo` and the largest to `*hi`. The program prints them separated by a
space.

## Example explained

Among 3, −7, 12, 0 the smallest is −7 and the largest is 12: the function writes `*lo = -7`, `*hi = 12`, and the program
prints `-7 12`.

## Edge cases

The hidden tests include only positive and only negative numbers: starting from 0 instead of the first element gives a
wrong answer.
