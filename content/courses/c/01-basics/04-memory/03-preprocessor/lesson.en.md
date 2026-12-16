---
title: "Preprocessor"
summary: "#include, #define, macros with parameters and their traps, #if and #ifdef, include guards"
---

## The problem

A buffer size, a pin number, a debug mode — values set once for the whole program. The preprocessor works on the text
**before** the compiler: it pastes in files and macros and switches pieces of code on or off.

## Minimal example

```c run
#include <stdio.h>

#define BUFFER_SIZE 64
#define SQUARE_BAD(x) x * x
#define SQUARE(x) ((x) * (x))
#define DEBUG

int main(void) {
    printf("%d\n", BUFFER_SIZE);
    printf("%d %d\n", SQUARE_BAD(1 + 2), SQUARE(1 + 2));
#ifdef DEBUG
    printf("debug build\n");
#endif
    return 0;
}
```

```output
64
5 9
debug build
```

## How it works

- `#include <file>` is a system header, `#include "file"` your own; the file's contents are pasted in as text.
- `#define NAME value` is a text replacement. A macro with parameters substitutes the arguments **as text**:
  `SQUARE_BAD(1 + 2)` becomes `1 + 2 * 1 + 2`, that is 5.
- The rule: every parameter and the whole macro go in parentheses: `((x) * (x))`.
- A statement macro is wrapped in `do { … } while (0)` so that it behaves as one statement in `if … else`.
- `#if`, `#ifdef`, `#ifndef`, `#else`, `#endif` — conditional compilation. Values can also come from outside:
  `-DDEBUG`.
- An **include guard** keeps a header from being pasted twice:

```c fragment
#ifndef SENSOR_H
#define SENSOR_H
int sensor_read(void);
#endif
```

## What breaks and why

A macro argument is evaluated as many times as the parameter appears in the text:

```c run
#include <stdio.h>

#define MAX(a, b) ((a) > (b) ? (a) : (b))

int main(void) {
    int i = 5;
    int m = MAX(i++, 3);
    printf("%d %d\n", m, i);
    return 0;
}
```

```output
6 7
```

`i++` ran twice. Where possible, write a `static inline` function instead of a macro: the arguments are evaluated
exactly once, and the types are checked.

## Common mistakes

- A semicolon at the end of `#define N 10;` — it lands in every place of use.
- A macro without parentheses around the parameters or the whole expression.
- Arguments with side effects (`i++`, a function call) in macros.

## Summary

The preprocessor does text replacements before compilation. Parentheses around everything, `do { } while (0)` for
statements, include guards in every header, `static inline` instead of a macro where possible.
