## Direction

Two pointers: one reads every element, the other points to the last unique value written.

## Key idea

`w` first points to `a[0]` (the first element is always unique). For each next `*p`: if it differs from
`*w`, advance `w` and write `*p` there. The answer is `w - a + 1`.

## Near solution

`int *w = a; for (const int *p = a + 1; p != a + n; p++) if (*p != *w) *++w = *p; return (int)(w - a) + 1;`
