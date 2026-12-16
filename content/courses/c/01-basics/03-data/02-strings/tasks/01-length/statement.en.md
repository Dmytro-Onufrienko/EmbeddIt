---
title: "Length without strlen"
---

## What to do

Count the length of a string yourself, without `strlen`: the number of characters before the terminating `'\0'`.

## What is given

```c
size_t my_strlen(const char *s);
```

A hidden program reads the string, calls `my_strlen` and prints the result. You do not read anything from the keyboard,
and `strlen` must not be used.

## Input

The function gets a string `s` terminated by `'\0'`: up to 1 000 000 characters, possibly empty. The hidden program
reads the buffer capacity on the first line and the string itself on the second.

## Output

The function returns the number of characters before `'\0'` (the `'\0'` itself is not counted); the program prints it.

## Example explained

The string `radar` has five letters followed by `'\0'`. The answer is `5`.

## Edge cases

The hidden tests include an empty string (answer 0) and a one-character string.
