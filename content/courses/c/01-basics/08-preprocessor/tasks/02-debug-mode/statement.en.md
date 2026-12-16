---
title: "Debug mode"
---

## What to do

In the header `log.h` define a macro `LOG(msg)` that prints a message only in a debug build:

- if `DEBUG` is defined — prints `[debug] `, the string `msg` and a newline;
- otherwise — does nothing and leaves no code in the program.

The macro must work as an ordinary statement, including in `if (…) LOG(m); else …`.

## What is given

The hidden program consists of two files, and both include `log.h`. The first starts with `#define DEBUG` and
contains:

```c
if (flag)
    LOG(msg);
else
    puts("skip");
```

The second — without `DEBUG` — then calls `LOG(msg)` once more for every line, and that call must print nothing.
You do not read anything from the keyboard.

## Input

The hidden program reads the first line — the number of lines q (1 ≤ q ≤ 100), then q lines `flag message`: the flag
is 0 or 1, the message is one word of up to 63 characters.

## Output

For every line — either `[debug] message` or `skip`.

## Example explained

The line `1 armed`: the flag is 1, the debug file calls `LOG` and prints `[debug] armed`. The line `0 ignored`:
`skip` is printed. The `LOG` calls in the file without `DEBUG` added nothing.
