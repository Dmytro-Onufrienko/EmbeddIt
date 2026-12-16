---
title: "Status flags"
---

## What to do

A drone's status word is a `uint32_t`, each of the bits 0…31 is a separate flag. Write three functions: set a bit,
clear a bit and test a bit.

## What is given

```c
uint32_t set_flag(uint32_t status, int bit);   /* returns status with the bit set */
uint32_t clear_flag(uint32_t status, int bit); /* returns status with the bit cleared */
int has_flag(uint32_t status, int bit);        /* 1 if the bit is set, otherwise 0 */
```

A hidden program starts with `status = 0` and runs commands: `S n` — `status = set_flag(status, n)`, `C n` —
`status = clear_flag(status, n)`, `T n` — the test `has_flag(status, n)`. You do not read anything from the keyboard.

## Input

The hidden program reads the first line — the number of commands q (1 ≤ q ≤ 100), then q lines: the letter `S`, `C`
or `T` and a bit number from 0 to 31.

## Output

After `S` and `C` — the status as eight hex digits (`%08x`), after `T` — `1` or `0`.

## Example explained

`S 0` sets bit 0: `00000001`. `S 3` adds bit 3 (value 8): `00000009`. `T 3` — bit 3 is set: `1`. `C 0` clears bit 0:
`00000008` is left.

## Edge cases

Clearing a bit that is already 0 (the status does not change) and the top bit 31.
