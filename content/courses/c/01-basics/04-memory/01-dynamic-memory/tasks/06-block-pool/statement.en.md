---
title: "Block pool"
---

## What to do

NASA rule 3 forbids `malloc` after startup, but telemetry messages still need to live somewhere. The answer is a
pool: 32 blocks of 16 bytes in static memory, allocation and release in O(1), no fragmentation. The pool must also
be protected: a double free or a "foreign" pointer must not break it.

## What is given

The interface is in `pool.h` (read-only):

```c
void pool_init(void);
void *pool_alloc(void);
int pool_free(void *p);
```

`pool_alloc` returns any free block or `NULL`. `pool_free` returns −1 and changes nothing if `p` is `NULL`, does
not belong to the pool, does not point to the start of a block, or the block is already free. The hidden program
calls `pool_init` once, then runs the commands. It writes its own marker into every allocated block and checks
before freeing that nobody overwrote it.

## Input

The first line is q (1 ≤ q ≤ 100 000). Then commands: `a` — allocate (blocks are numbered in the order of
successful allocations, from 0), `f k` — free block k, `x k` — free the address "block k + 1 byte", `n` — free
`NULL`, `o` — free the address of a variable outside the pool.

## Output

For `a` — `ok` or `full`. For the others — `ok` or `error`; preceded by `corrupt` if the block's marker was
overwritten (that is, the pool handed out the same block twice).

## Example explained

33 `a` commands in a row: `ok` 32 times, then `full`. `f 0` → `ok`, a second `f 0` → `error`, because the block
is already free.

## Edge cases

A double free, a pointer into the middle of a block, `NULL`, an address outside the pool, freeing and
reallocating in circles, a full pool.
