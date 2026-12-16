## Direction

Two steps: align the start, then check whether n bytes fit.

## Key idea

Round up to 8: `(used + 7) & ~(size_t)7`. A check without overflow: first `off <= cap`, then
`n <= cap - off` — the subtraction here cannot overflow, while `off + n` can.

## Near solution

`size_t off = (a->used + 7) & ~(size_t)7; if (n == 0 || off > a->cap || n > a->cap - off) return NULL; a->used = off + n; return a->base + off;`
