## Direction

First all checks, then the computation, then the writes. Not the other way round.

## Key idea

Four error conditions: `q == NULL`, `r == NULL`, `b == 0`, `a == INT_MIN && b == -1` (`INT_MIN` comes from
`<limits.h>`). If you write `*q` before checking `r`, then with `r == NULL` you report an error but `*q` has
already changed.

## Near solution

`if (q == NULL || r == NULL || b == 0 || (a == INT_MIN && b == -1)) return -1; *q = a / b; *r = a % b; return 0;`
