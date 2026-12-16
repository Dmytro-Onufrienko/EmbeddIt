---
title: "Clamping"
---

## What to do

Write a function that keeps a value within an allowed range — this is how an autopilot stops a throttle command from
going out of bounds.

## What is given

```c
int clamp(int x, int lo, int hi);
```

A hidden program reads the data itself, calls `clamp` for each request and prints the result. You do not read anything
from the keyboard — write only the function.

## Input

The function gets three integers `x`, `lo`, `hi`, with `lo ≤ hi` guaranteed. The hidden program reads the number of
requests q and then q lines of three numbers `x lo hi`.

## Output

The function returns `lo` if `x < lo`; `hi` if `x > hi`; otherwise `x` itself. The program prints each result on its own
line.

## Example explained

−5 is less than 0 — `0` is returned; 42 is within [0, 100] — `42`; 250 is greater than 100 — `100`.

## Edge cases

The hidden tests include `lo = hi`, negative bounds and `x` equal to a bound.
