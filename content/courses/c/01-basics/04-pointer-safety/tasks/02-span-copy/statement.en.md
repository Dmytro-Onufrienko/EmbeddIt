---
title: "Bounds-checked copy"
---

## What to do

Firmware moves data within one buffer: drops a processed packet header, makes room for a new field. The "from"
and "to" regions may overlap, and the offsets come from the packet and can be anything — even such that
`off + count` overflows an `int`. Write a copy that never leaves the buffer.

## What is given

```c
int copy_span(int *buf, int len, int dst, int src, int count);
```

Copies `count` elements from `buf[src…]` to `buf[dst…]` as if they were all read first and then written (like
`memmove`). Returns 0. If `buf == NULL`, any of the numbers is negative, or a region goes past `len`, it returns −1
and changes nothing. The hidden program reads the input, calls your function and prints the result. Write only the function.

## Input

The first line is len and q (1 ≤ len ≤ 100 000, 1 ≤ q ≤ 100 000). The second is the len buffer values. Then q
lines `dst src count`, each number from −2³¹ to 2³¹ − 1. The sum of all valid counts is at most 2 · 10⁶.

## Output

For each operation — `ok` or `error`, and at the end the buffer after all operations.

## Example explained

Buffer 1 2 3 4 5, operation `1 0 3` (copy 3 elements from 0 to 1): the result is 1 1 2 3 5, not 1 1 1 1 5 as a
naive left-to-right copy would give.

## Edge cases

Overlap in both directions, `count = 0`, a region exactly to the end of the buffer, `src + count` above
2³¹ − 1, negative values.
