---
title: "Swapping values"
---

## What to do

Write a function that swaps the values of the caller's two variables. Without pointers this is impossible: the function
would only get copies.

## What is given

```c
void swap(int *a, int *b);
```

A hidden program calls `swap(&a, &b)` for each pair and prints `a b`. You do not read anything from the keyboard.

## Input

The function gets the addresses of two `int` variables (any `int` values). The hidden program reads the number of pairs
q and then q lines `a b`.

## Output

After the call `a` must hold the old value of `b`, and `b` the old value of `a`. The program prints `a b` for each pair.

## Example explained

The pair `1 2`: after the swap a = 2, b = 1, and the program prints `2 1`.

## Edge cases

The hidden tests include the largest and smallest `int` values: swapping through a sum and difference overflows on them.
