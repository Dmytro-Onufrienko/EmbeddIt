---
title: "Copying a string"
---

## What to do

Write your own string copy function `my_strdup`: it allocates new memory, copies the string into it together with
`'\0'` and returns a pointer to the copy (or `NULL` when there is no memory). Do not use the library `strdup`.

## What is given

```c
char *my_strdup(const char *s);
```

A hidden program reads a string, calls your function, overwrites the original with `X` characters, prints the copy
and frees it with `free`. You do not read anything from the keyboard.

## Input

The hidden program reads the first line — the length n (0 ≤ n ≤ 10⁶), and the second — the string itself of n
characters (it may be empty).

## Output

The program prints the copy and a `|` at the end, so you can see where the string ends. If the function returned
`NULL` or the same pointer `s`, it prints `not a copy`.

## Example explained

The string is `radar`. The copy lives in separate memory, so overwriting the original did not touch it: the program
prints `radar|`.

## Edge cases

An empty string: the copy is a single `'\0'` byte, the answer is `|`.
