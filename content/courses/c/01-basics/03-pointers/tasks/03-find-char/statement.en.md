---
title: "Finding a character"
---

## What to do

Find the first occurrence of a character in a string and return a pointer to it — or `NULL` if the character is not
there.

## What is given

```c
const char *find_char(const char *s, char c);
```

A hidden program calls `find_char` and computes the position from the pointer itself. You do not read anything from the
keyboard.

## Input

The function gets a string `s` (up to 1 000 000 characters, possibly empty) and a character `c` that is not `'\0'`. The
hidden program reads the buffer capacity and the character on the first line, the string itself on the second.

## Output

The function returns a pointer to the first `c` in `s`, or `NULL`. The program prints the position of the found
character (from 0), or `-1` if it got `NULL`.

## Example explained

In `hello!` the character `l` first appears at position 2 (h — 0, e — 1, l — 2). The function returns `s + 2`, and the
program prints `2`.

## Edge cases

The hidden tests include the character at the first and the last position, several equal characters and an empty
string. Returning a pointer to the terminating `'\0'` instead of `NULL` is wrong.
