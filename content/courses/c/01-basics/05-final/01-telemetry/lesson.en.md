---
title: "Putting a program together"
summary: "Header and implementation, static, sorting with qsort and a comparison function"
---

## The problem

A real program is more than one `main` function. Types and declarations live in a header (`.h`), the implementation in
a `.c`, and helper functions are hidden inside the file. The level's capstone task is built exactly like this, and it
needs one more thing: sorting.

## Minimal example

```c run
#include <stdio.h>
#include <stdlib.h>

typedef struct {
    int id;
    int value;
} Reading;

static int by_id(const void *a, const void *b) {
    const Reading *x = a, *y = b;
    return (x->id > y->id) - (x->id < y->id);
}

int main(void) {
    Reading r[] = { { 7, 20 }, { 3, -5 }, { 5, 11 } };
    size_t n = sizeof r / sizeof r[0];
    qsort(r, n, sizeof r[0], by_id);
    for (size_t i = 0; i < n; i++) printf("%d:%d\n", r[i].id, r[i].value);
    return 0;
}
```

```output
3:-5
5:11
7:20
```

## How it works

- `qsort(array, count, element_size, compare)` sorts anything in O(n log n). The comparison function receives two
  `const void *` — the addresses of the elements — and returns a negative number, zero or a positive number.
- `(x > y) - (x < y)` gives −1, 0 or 1 with no risk of overflow.
- `static` before a function in a `.c` makes it visible only in that file: helpers do not clash with names in other
  files.
- The **header** holds what other files need: types, prototypes, constants — and an include guard. The
  **implementation** includes its own header so that the compiler checks that declarations and definitions match.

```c fragment
/* sensor.h */
#ifndef SENSOR_H
#define SENSOR_H
typedef struct { int id; int value; } Reading;
int sensor_parse(const char *line, Reading *out);
#endif

/* sensor.c */
#include "sensor.h"
static int in_range(int v) { return v >= -1000 && v <= 1000; }
int sensor_parse(const char *line, Reading *out) { /* ... */ }
```

## What breaks and why

Comparing by subtraction overflows on large values and sorts wrongly:

```c fragment
return x->id - y->id;     /* INT_MAX - (-1) overflows */
```

## Common mistakes

- A comparison function that returns only 0 and 1 (`x > y`) — `qsort` cannot tell "less" from "equal".
- An element size of `sizeof r` instead of `sizeof r[0]`.
- Function definitions in a header without `static inline` — a link error once the header is included in two files.

## Summary

Types and prototypes go in the header, the implementation and `static` helpers in the `.c`. For sorting there is
`qsort` with a comparison function that returns −1, 0 or 1.
