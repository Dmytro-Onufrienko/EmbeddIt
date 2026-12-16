---
title: "Operators"
summary: "Arithmetic, integer division and remainder, precedence, comparisons and logic"
---

## The problem

Average a set of readings, turn flight seconds into hours and minutes, check several conditions at once. All of that is
operators, and each has its traps.

## Minimal example

```c run
#include <stdio.h>

int main(void) {
    int total = 7, parts = 2;
    printf("%d %d\n", total / parts, total % parts);   /* integer division and remainder */
    printf("%.1f\n", total / 2.0);                     /* one operand is double */
    printf("%d\n", 2 + 3 * 4);                         /* * before + */
    printf("%d\n", total > 5 && parts != 0);           /* comparisons give 1 or 0 */
    return 0;
}
```

```output
3 1
3.5
14
1
```

## How it works

- `/` between two integers drops the fraction (towards zero: `-7 / 2` is `-3`). `%` is the remainder; `-7 % 2` is `-1`.
- If at least one operand is floating, the division is floating. `(double)total` does the same explicitly.
- Precedence: `* / %` before `+ -`, comparisons before `&&`, `&&` before `||`. When in doubt — parentheses.
- Comparisons and logical operators give an `int`: 1 is true, 0 is false. `&&` and `||` skip the right side when the
  answer is already known (`p != 0 && x / p > 1` is safe).
- `x++` gives the old value, `++x` the new one.

## What breaks and why

An average through integer division silently loses the fraction:

```c run
#include <stdio.h>

int main(void) {
    int a = 1, b = 2, c = 2;
    double wrong = (a + b + c) / 3;        /* integer division first, then conversion */
    double right = (a + b + c) / 3.0;
    printf("%.2f %.2f\n", wrong, right);
    return 0;
}
```

```output
1.00 1.67
```

## Common mistakes

- `=` instead of `==` in a condition (`-Wall` warns).
- Integer division by zero is undefined behavior.
- `a < b < c` does not mean "b between a and c": `a < b` (0 or 1) is computed first.

## Summary

Integer division drops the fraction, `%` is the remainder. You need not memorize precedence — you must use parentheses.
