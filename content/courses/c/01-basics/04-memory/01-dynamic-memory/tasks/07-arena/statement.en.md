---
title: "Arena"
---

## What to do

Processing one camera frame needs many temporary buffers of different sizes, and after the frame none of them is
needed. An arena (bump allocator) hands out memory from a block allocated in advance, just by moving a counter, and
frees everything with one reset. The request size comes from outside, so it can be anything, even `SIZE_MAX`.

## What is given

The interface is in `arena.h` (read-only):

```c
void *arena_alloc(Arena *a, size_t n);
void arena_reset(Arena *a);
```

`arena_alloc` returns a region of n bytes starting at an offset that is a multiple of 8, right after what is
already taken; `used` becomes the end of that region. If n = 0 or the region does not fit in `cap`, it returns
`NULL` and changes nothing. `arena_reset` frees everything. The hidden program allocates `base` and prints the
offsets of the regions handed out.

## Input

The first line is cap and q (1 ≤ cap ≤ 10⁶, 1 ≤ q ≤ 100 000). Then commands: `a n` (0 ≤ n ≤ 2⁶⁴ − 1; a number
above the platform's `SIZE_MAX` is replaced with `SIZE_MAX`) or `r` (reset).

## Output

For `a` — the offset from `base` or `null`; for `r` — `reset`.

## Example explained

cap = 64: `a 5` → 0 (5 taken), `a 3` → 8 (alignment, 11 taken), `a 16` → 16, `a 33` → `null` (32 + 33 > 64),
`a 32` → 32, `a 1` → `null` (no room).

## Edge cases

A request exactly to the end of the arena, n = 0, n = `SIZE_MAX` (the sum `off + n` overflows — a check by
addition lets such a request through), reset and allocate again.
