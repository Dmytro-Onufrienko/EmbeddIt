---
title: "Greatest common divisor"
---

## What to do

Write a function that finds the greatest common divisor of two numbers with Euclid's algorithm. The running time must
grow like the logarithm of the numbers, so subtracting one at a time will not do.

## What is given

```c
int gcd(int a, int b);
```

A hidden program reads the data, calls `gcd` for each pair and prints the result. You do not read anything from the
keyboard.

## Input

The function gets two non-negative integers `a` and `b` (up to 2·10⁹, not both zero). The hidden program reads the
number of pairs q and then q lines `a b`.

## Output

The function returns gcd(a, b); the program prints each on its own line.

## Example explained

Divisors of 12: 1, 2, 3, 4, 6, 12; divisors of 18: 1, 2, 3, 6, 9, 18. The greatest common one is `6`.

## Edge cases

The hidden tests include pairs with zero (gcd(0, 7) = 7) and numbers near 2·10⁹.
