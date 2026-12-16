---
title: "Conditions and loops"
summary: "if/else, switch, for, while, do-while; a loop until a marker value"
---

## The problem

A program has to decide (is the charge enough, or is it time to return?) and to repeat (process readings while they
keep coming). That is what conditions and loops are for.

## Minimal example

```c run
#include <stdio.h>

int main(void) {
    int readings[] = { 12, -3, 7, 0 };
    int sum = 0;
    for (int i = 0; readings[i] != 0; i++) {   /* stop at the marker 0 */
        if (readings[i] < 0) {
            printf("skip %d\n", readings[i]);
            continue;
        }
        sum += readings[i];
    }
    printf("sum %d\n", sum);
    return 0;
}
```

```output
skip -3
sum 19
```

## How it works

- `if (condition) … else if (…) … else …` — checks in order; the first true branch runs.
- `switch (x) { case 1: …; break; default: … }` — a choice by an integer value; without `break` execution falls
  through into the next `case`.
- `for (start; condition; step)` — when the number of steps is known or there is a counter.
- `while (condition)` — as long as the condition holds; `do { … } while (condition);` — the body runs at least once.
- `break` leaves the loop, `continue` goes to the next step.
- In embedded systems the main loop of a program is usually endless: `for (;;) { … }`.

## What breaks and why

A condition that never becomes false is an endless loop. Here the counter is unsigned and never goes below zero:

```c fragment
for (unsigned i = 10; i >= 0; i--) {   /* i >= 0 is always true for unsigned */
    /* ... runs forever ... */
}
```

## Common mistakes

- A semicolon after `if (x > 0);` or `for (...);` — the body becomes empty.
- A missing `break` in `switch`.
- Off by one: `i <= n` instead of `i < n` for an array of n elements.

## Summary

Conditions choose the path, loops repeat. Every loop needs a condition that eventually becomes false, or an explicit
`break`.
