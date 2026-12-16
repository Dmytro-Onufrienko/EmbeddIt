---
title: "Prime number"
---

## What to do

Write a function that checks whether a number is prime. It is enough to look for divisors up to √n — otherwise large
numbers will not fit in the time limit.

## What is given

```c
int is_prime(int n);
```

A hidden program reads the numbers, calls `is_prime` for each and prints the result. You do not read anything from the
keyboard.

## Input

The function gets an integer n (0 ≤ n ≤ 2·10⁹). The hidden program reads the count q and then q numbers, each on its own
line.

## Output

The function returns 1 if n is prime and 0 otherwise. The program prints each result on its own line.

## Example explained

2 is prime (`1`); 9 = 3 · 3 is not (`0`); 17 is divisible only by 1 and itself (`1`); 1 is not prime by definition
(`0`).

## Edge cases

The hidden tests include 0, a large prime near 2·10⁹ and a large composite. Make sure `i * i` does not overflow `int`.
