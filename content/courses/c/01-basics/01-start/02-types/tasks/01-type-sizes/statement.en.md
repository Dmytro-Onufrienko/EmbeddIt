---
title: "Type sizes"
---

## What to do

Print the size in bytes of each of eight types, one per line, in this order:
`char`, `int`, `float`, `double`, `int8_t`, `uint16_t`, `int32_t`, `uint64_t`.

## Input

There is no input: the program reads nothing.

## Output

Exactly 8 lines. Each line is the type's name, a space and its size in bytes (`sizeof`), for example `char 1`.

## Example explained

`sizeof(char)` is 1 by definition; `int8_t` and `uint16_t` take exactly 1 and 2 bytes because they are exact-width
types. The sizes of `int`, `float` and `double` depend on the platform; here they are those of the site's compiler.
