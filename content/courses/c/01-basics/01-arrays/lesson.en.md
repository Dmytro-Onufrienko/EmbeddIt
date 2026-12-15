---
title: "Arrays"
summary: "Indices from 0, out of bounds, arrays in functions, tables, 2D, prefix sums, binary search"
---

## The problem

Five temperature readings, a buffer of received bytes, a calibration table — these are sequences of values of one
type. An array keeps them next to each other in memory and gives access by position.

## Minimal example

```c run
#include <stdio.h>

#define N 5

int sum(const int a[], int n) {   /* the array arrives as a pointer: its length must be passed */
    int s = 0;
    for (int i = 0; i < n; i++) s += a[i];
    return s;
}

int main(void) {
    int temps[N] = { 21, 23, 22, 25, 24 };
    printf("first %d, last %d\n", temps[0], temps[N - 1]);
    printf("sum %d\n", sum(temps, N));
    printf("size %zu bytes, %zu elements\n", sizeof temps, sizeof temps / sizeof temps[0]);
    return 0;
}
```

```output
first 21, last 24
sum 115
size 20 bytes, 5 elements
```

## How it works

- `int temps[5]` — five `int`s in a row in memory. Indices go from `0` to `4`.
- The size of an array is fixed and known at compile time; the number of elements is `sizeof a / sizeof a[0]`, but
  only where the array is declared.
- An array is passed to a function as a **pointer** to its first element: the function does not know the length, so
  it is passed as a separate parameter. `const` promises that the function does not change the array.
- An uninitialized local array holds garbage; `int a[5] = {0};` fills it with zeros.

## What breaks and why

C does not check bounds. A write past the end of an array corrupts neighbouring variables or the return address —
this is undefined behaviour; the program may "work" for years and break after a compiler change:

```c fragment
int temps[5];
temps[5] = 0;            /* index 5 is outside 0..4 */
```

AddressSanitizer (`-fsanitize=address`) catches such a write and stops the program with a `stack-buffer-overflow`
report and the line number — turn it on during development.

## A table instead of conditions

A constant array often replaces a chain of `if`/`switch`: the value is simply taken by index. Firmware stores
calibration curves, sine tables and display character codes this way. `static const` puts the table in flash
instead of RAM, which matters on a microcontroller.

```c run
#include <stdio.h>

static const int DAYS[12] = { 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31 };

int main(void) {
    int month = 4;                        /* April */
    printf("month %d has %d days\n", month, DAYS[month - 1]);
    int total = 0;
    for (int m = 0; m < 12; m++) total += DAYS[m];
    printf("year has %d days\n", total);
    return 0;
}
```

```output
month 4 has 30 days
year has 365 days
```

The index is `month - 1`, because months count from 1 and the array from 0. This is the most common source of
off-by-one errors.

## Two-dimensional arrays

`int grid[2][3]` is 2 rows of 3 elements, stored one after another in memory, row by row. Element `[r][c]` is
number `r * COLS + c`. A display frame buffer and a sensor matrix are laid out this way.

```c run
#include <stdio.h>

#define ROWS 2
#define COLS 3

int main(void) {
    int grid[ROWS][COLS] = { { 1, 2, 3 }, { 4, 5, 6 } };
    for (int r = 0; r < ROWS; r++)
        for (int c = 0; c < COLS; c++)
            printf("%d%c", grid[r][c], c == COLS - 1 ? '\n' : ' ');
    printf("grid[1][0] is element %d in memory\n", 1 * COLS + 0);
    return 0;
}
```

```output
1 2 3
4 5 6
grid[1][0] is element 3 in memory
```

## Three techniques that make array work fast

A naive solution often uses a nested loop: for each of n elements it walks the array again, which is n² steps. For
n = 100 000 that is 10¹⁰ operations — minutes instead of milliseconds. Three techniques come up in tasks all the
time.

**1. Prefix sums.** If you need the sum of a segment many times, compute `prefix[i]` — the sum of the first i
elements — once. Then the sum of `a[l..r]` is `prefix[r + 1] - prefix[l]`: one subtraction instead of a loop.

```c run
#include <stdio.h>

#define N 6

int main(void) {
    int a[N] = { 3, 1, 4, 1, 5, 9 };
    long long prefix[N + 1];              /* prefix[i] = a[0] + ... + a[i-1] */
    prefix[0] = 0;
    for (int i = 0; i < N; i++) prefix[i + 1] = prefix[i] + a[i];

    /* sum of a[2..4] (4 + 1 + 5): one subtraction instead of a loop */
    printf("%lld\n", prefix[5] - prefix[2]);
    printf("%lld\n", prefix[N] - prefix[0]);
    return 0;
}
```

```output
10
23
```

**2. Binary search in a sorted array.** Compare with the middle and drop the half that cannot contain the answer.
About 17 steps find a position among 100 000 elements, where a linear search takes up to 100 000 steps.

```c run
#include <stdio.h>

/* First index with a[i] >= x in a sorted array, or n if there is none. */
int lower_bound(const int a[], int n, int x) {
    int lo = 0, hi = n;                   /* the answer is somewhere in [lo, hi] */
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] < x) lo = mid + 1;     /* a[mid] and everything left of it are too small */
        else hi = mid;                    /* mid may be the answer: keep it */
    }
    return lo;
}

int main(void) {
    int t[] = { 10, 20, 20, 30, 50 };
    printf("%d %d %d\n", lower_bound(t, 5, 20), lower_bound(t, 5, 25), lower_bound(t, 5, 60));
    return 0;
}
```

```output
1 3 5
```

The search range is half-open: `hi = n` means "maybe there is no such element at all". `lo + (hi - lo) / 2` instead
of `(lo + hi) / 2` does not overflow on large indices.

**3. Two pointers.** Two indices move through the array(s) only forward, so together they make at most 2n steps.
This is how two sorted logs are merged into one, a pair with a given sum is found, or duplicates are removed in
place. The full version is in this topic's tasks.

## Common mistakes

- A loop `for (i = 0; i <= n; i++)` — one extra step past the end.
- `sizeof a` inside a function: there `a` is a pointer, and the result is the size of a pointer, not of the array.
- An array of millions of elements as a local variable: the stack is small (kilobytes on a microcontroller).

## Summary

An array is values of one type in a row, indices from 0, and you check the bounds yourself. Pass an array to a
function together with its length.
