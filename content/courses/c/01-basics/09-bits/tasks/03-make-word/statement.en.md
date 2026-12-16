---
title: "Two bytes into a word"
---

## What to do

A sensor sends a 16-bit value as two bytes: the high one first, then the low one. Write a function `make_word` that
assembles the word from them.

## What is given

```c
uint16_t make_word(uint8_t hi, uint8_t lo);
```

A hidden program reads pairs of bytes, calls your function and prints the word. You do not read anything from the
keyboard.

## Input

The hidden program reads the first line — the number of pairs q (1 ≤ q ≤ 100), then q lines of two bytes in hex (from
`00` to `ff`): the high and the low one.

## Output

For every pair — the word as four hex digits (`%04x`).

## Example explained

The high byte `12` is shifted left by 8 bits and becomes `1200`; adding the low `34` gives `1234`.

## Edge cases

A zero high byte (`00ff`) and two bytes with all digits used (`abcd`).
