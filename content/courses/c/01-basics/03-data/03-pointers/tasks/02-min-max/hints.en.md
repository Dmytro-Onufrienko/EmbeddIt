## Direction

Two results — two output parameters: write through `*lo` and `*hi`.

## Key idea

As in the series task: start from `a[0]`, not from zero.

## Near solution

`*lo = *hi = a[0]; for (int i = 1; i < n; i++) { if (a[i] < *lo) *lo = a[i]; if (a[i] > *hi) *hi = a[i]; }`
