---
title: "Flags from a config file"
---

## What to do

At startup the autopilot reads a config file: every line turns one bit of a 32-bit mode word on or off. Write a
function `load_flags` that applies the lines of the file `path` one by one to `*flags` and returns the number of lines
applied. If the file cannot be opened, return −1 and leave `*flags` unchanged.

## What is given

```c
#include <stdint.h>

int load_flags(const char *path, uint32_t *flags);
```

A hidden program sets the initial value of `flags`, creates the file `config.cfg` when needed, calls your function
with this name and prints the result and the new word. You do not read anything from the keyboard.

## Input

The hidden program reads the first line: the initial word in hexadecimal (up to 8 digits) and `1` — create the file,
or `0` — do not create it. After `1` the rest of the input is written to `config.cfg`: up to 10⁶ lines `bit state`,
where bit is from 0 to 31 and state is 1 (on) or 0 (off).

## Output

One line: the function's result and the word `flags` as eight hexadecimal digits (`%08x`).

## Example explained

The initial word is `00000001`. The line `4 1` turns bit 4 on (`00000011`), `0 0` turns bit 0 off (`00000010`),
`31 1` turns the top bit on (`80000010`). 3 lines were applied.

## Edge cases

No file (−1, the word is unchanged), an empty file, bit 31, turning on a bit that is already on and turning off one
that is off — afterwards the state must be exactly the one in the line, not the opposite.
