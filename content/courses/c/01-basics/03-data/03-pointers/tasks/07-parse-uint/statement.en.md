---
title: "Parsing with an end pointer"
---

## What to do

`strtol` returns not only the number but also where parsing stopped — that is how all numbers can be taken out of
one string in turn. Write your own such function for unsigned numbers: the telemetry line `T=21;V=12,,300` holds
three numbers.

## What is given

```c
const char *parse_uint(const char *s, unsigned *out);
```

If `*s` is a digit, the function reads all consecutive digits, stores the number in `*out` and returns a pointer to
the first character after them. If `*s` is not a digit, it returns `NULL` and leaves `*out` unchanged. The hidden
program walks each line: where `parse_uint` returns `NULL`, it moves one character on.

## Input

The first line is q (1 ≤ q ≤ 100 000), then q lines of up to 200 characters without spaces. Every number is at
most 10⁹.

## Output

For each line — the count of numbers and their sum, separated by a space.

## Example explained

`T=21;V=12,,300`: the numbers 21, 12 and 300 → `3 333`. A line without digits → `0 0`.

## Edge cases

A number at the very start and at the very end of the line, leading zeros (`007` is 7), an empty line, a line of
digits only.
