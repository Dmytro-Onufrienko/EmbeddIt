---
title: "Pointers"
summary: "Address and dereference, NULL, output parameters, pointer arithmetic"
---

## The problem

A function receives a copy of its argument and cannot change the caller's variable. A pointer is the address of a
variable. Given the address, a function can change the original. On a microcontroller, peripheral registers are
addresses too, and working with them is working through pointers.

## Minimal example

```c run
#include <stdio.h>

void reset(int *value) { *value = 0; }

int main(void) {
    int counter = 5;
    int *p = &counter;
    *p += 1;
    printf("%d\n", counter);

    reset(&counter);
    printf("%d\n", counter);

    int a[3] = { 10, 20, 30 };
    int *q = a;            /* the array name decays to a pointer to its first element */
    printf("%d %d\n", *(q + 1), q[2]);
    return 0;
}
```

```output
6
0
20 30
```

## How it works

- `&x` is the address of `x`; `int *p` is a variable holding the address of an `int`; `*p` is the value at the address
  (dereferencing).
- **Output parameter**: a function receives `int *out` and writes `*out = …` — this is how several results are
  returned.
- `p + 1` points to the next element, not the next byte: the step is `sizeof(*p)`. `p[i]` is the same as `*(p + i)`.
- `NULL` is a pointer to "nowhere". Functions that may find nothing return `NULL`; check for it before dereferencing.
- `const int *p` — the data cannot be changed through `p`; this is how a function promises to only read.

## What breaks and why

Dereferencing `NULL` or a "dangling" pointer is undefined behaviour. The most common case is returning the address of
a local variable, which disappears together with the call:

```c fragment
int *make_counter(void) {
    int counter = 0;
    return &counter;     /* counter no longer exists after return */
}
```

## The range [begin, end)

Instead of "array + length", a function can take two pointers: to the first element and to the position **just past
the last** one. An empty range is `begin == end`, and the number of elements is the pointer difference, of type
`ptrdiff_t`. The C++ standard library algorithms work this way.

```c run
#include <stddef.h>
#include <stdio.h>

int sum_range(const int *begin, const int *end) {
    int s = 0;
    for (const int *p = begin; p != end; p++) s += *p;
    return s;
}

int main(void) {
    int a[5] = { 1, 2, 3, 4, 5 };
    printf("%d\n", sum_range(a, a + 5));       /* a + 5: one past the end, never dereferenced */
    printf("%d\n", sum_range(a + 1, a + 3));   /* elements 1 and 2 */
    ptrdiff_t count = (a + 5) - a;
    printf("%td elements\n", count);
    return 0;
}
```

```output
15
5
5 elements
```

Forming the pointer `a + 5` (one past the end) is allowed, dereferencing it is not. A pointer further than that, or
before the start of the array (`a - 1`), is undefined behavior even without a dereference (C11 6.5.6).

## A string through char *

A string is convenient to walk with a pointer that moves to `'\0'`. A pointer parameter is a copy too: the function
moves its own copy, and the caller's pointer stays where it was.

```c run
#include <stdio.h>

int count_char(const char *s, char c) {
    int n = 0;
    for (; *s != '\0'; s++)        /* s is a local copy: moving it does not affect the caller */
        if (*s == c) n++;
    return n;
}

int main(void) {
    const char *msg = "GPGGA,1,,3";
    printf("%d commas\n", count_char(msg, ','));
    printf("%s\n", msg + 6);       /* the string starting at index 6 */
    return 0;
}
```

```output
3 commas
1,,3
```

`msg + 6` is the address of the seventh character, the "tail" of the string without copying. `strchr` and `strstr`
work this way: they return a pointer into the same string.

## Common mistakes

- `int *p; *p = 5;` — the pointer is uninitialized and the write goes to a random address.
- `scanf("%d", x)` instead of `scanf("%d", &x)`.
- Dereferencing a search result without checking for `NULL`.

## Summary

A pointer is an address. `&` takes the address, `*` gets the value. Through a pointer a function changes the original
and returns several results; before dereferencing, make sure the pointer is valid.
