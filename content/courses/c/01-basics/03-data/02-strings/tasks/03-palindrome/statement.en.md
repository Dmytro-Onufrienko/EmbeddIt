---
title: "Palindrome callsign"
---

## What to do

Check whether a callsign reads the same left to right and right to left, ignoring letter case.

## What is given

```c
int is_palindrome(const char *s);
```

A hidden program reads the string, calls `is_palindrome` and prints the result. You do not read anything from the
keyboard.

## Input

The function gets a string `s` of Latin letters and digits, up to 1 000 000 characters; it may be empty. The hidden
program reads the buffer capacity on the first line and the string itself on the second.

## Output

The function returns 1 if the string is a palindrome (upper- and lowercase letters count as equal) and 0 otherwise. An
empty string is a palindrome. The program prints the result.

## Example explained

`Radar`: the first letter `R` and the last `r` are equal ignoring case, the second `a` and the second-to-last `a` too,
`d` is in the middle. The answer is `1`.

## Edge cases

The hidden tests include an empty string, a string of mixed-case letters and digits, and a string of two different
letters.
