---
title: "Run-length encoding (RLE)"
---

## What to do

Camera bitmap telemetry or pin states often contain long runs of the same value. Run-length encoding (RLE)
replaces each run of equal characters with the character and the run length: `AAAABBBCCD` → `A4B3C2D1`. This
shrinks data for a slow radio link.

## What is given

```c
void rle(const char s[], char out[]);
```

`out` has room for 2 · length + 1 characters. The hidden program reads the lines, calls your function and prints the result. Write only the function.

## Input

One line of upper-case Latin letters, length 1 to 100 000.

## Output

The encoded string: for each run, the letter and the run length as a decimal number.

## Example explained

`AAAABBBCCD`: four A, three B, two C, one D → `A4B3C2D1`. A run of 12 `Z` letters → `Z12`.

## Edge cases

Runs longer than 9 (the length has several digits), a one-character string, a string without repeats (the
result is twice as long), the last run.
