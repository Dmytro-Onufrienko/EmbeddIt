---
title: "Modular power"
---

## What to do

Key exchange protocols (Diffie–Hellman, RSA) and frequency-hopping code generators compute bᵉ mod m for huge e.
Write a function that returns (base^exp) mod mod. A loop of exp multiplications will not do: with exp = 10¹⁸ it
never finishes.

## What is given

```c
unsigned long long mod_pow(unsigned long long base, unsigned long long exp, unsigned long long mod);
```

The hidden program reads the queries, calls `mod_pow` for each and prints the result.

## Input

0 ≤ base ≤ 10¹⁸, 0 ≤ exp ≤ 10¹⁸, 1 ≤ mod ≤ 10⁹ + 7. The hidden program reads the number of queries q
(1 ≤ q ≤ 100 000), then q lines `base exp mod`.

## Output

The function returns (base^exp) mod mod, a number from 0 to mod − 1. 0⁰ is taken as 1.

## Example explained

2¹⁰ = 1024, and 1024 mod 1000 = 24. 3²⁰⁰ mod 13 = 9: instead of 200 multiplications, 8 squarings are enough,
because 200 = 128 + 64 + 8.

## Edge cases

`mod = 1` (any number mod 1 is 0, even with exp = 0), `base` larger than `mod`, `base = 0`, exp up to 10¹⁸.
