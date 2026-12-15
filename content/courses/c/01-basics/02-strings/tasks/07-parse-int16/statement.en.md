---
title: "Robust int16 parsing"
---

## What to do

A ground station sends settings as text: `TRIM=-120`. The value goes into a 16-bit register, so it must be
between −32768 and 32767. `atoi` is dangerous here: `"12a"` gives 12, `"abc"` gives 0, and `"40000"` overflows the
register. Write a strict parsing function.

## What is given

```c
int parse_int16(const char s[], int fallback);
```

It returns the value if the whole string is a valid integer within int16, otherwise `fallback`. The hidden program reads the lines, calls your function and prints the result. Write only the function. The
program passes fallback = −100000 and prints `invalid` when exactly that comes back.

## Input

The first line is q (1 ≤ q ≤ 100 000), then q lines of up to 100 characters (a line may be empty).

## Output

For each line — the number or `invalid`. A valid string: an optional sign `+` or `-`, then at least one digit,
and nothing else (no spaces). Leading zeros are allowed.

## Example explained

`-120` → −120. `+007` → 7. `12a` → invalid (tail), `-` → invalid (no digits), `32768` → invalid (out of
range), while `-32768` → −32768.

## Edge cases

The bounds −32768 and 32767; very long numbers (`99999999999999999999`, must not overflow your variables
either); an empty string; a space inside or at the start; a sign alone.
