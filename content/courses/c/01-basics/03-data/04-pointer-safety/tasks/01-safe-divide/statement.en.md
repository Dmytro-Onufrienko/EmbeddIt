---
title: "Safe division"
---

## What to do

The navigation module divides distance by time. Division by zero or `INT_MIN / -1` (the result does not fit in an
`int`) is undefined behavior: on ARM it may be silent garbage, on x86 a crash. Write the function by the rules of
the lesson: check everything, return a status, write nothing until you are sure.

## What is given

```c
int safe_div(int a, int b, int *q, int *r);
```

Success: `*q = a / b`, `*r = a % b` (C division, truncating), returns 0. Error: returns −1 and changes **neither**
`*q` nor `*r`. An error is `q` or `r` being `NULL`, `b == 0`, or `a == INT_MIN` with `b == -1`. The hidden program reads the input, calls your function and prints the result. Write only the function.

## Input

The first line is q (1 ≤ q ≤ 100 000). Then q lines `a b mask`: −2³¹ ≤ a, b < 2³¹; mask from 0 to 3: bit 0 —
pass `NULL` instead of `q`, bit 1 — instead of `r`. The result variables are 777 before the call.

## Output

For each query — `ok` or `error`, then the values of both result variables.

## Example explained

`17 5 0` → `ok 3 2`. `-17 5 0` → `ok -3 -2` (in C the quotient rounds toward zero, the remainder takes the sign
of the dividend). `1 0 0` → `error 777 777`.

## Edge cases

`b = 0`, `INT_MIN / -1`, `INT_MIN / 1`, `NULL` for only one of the results (then the other must not change
either).
