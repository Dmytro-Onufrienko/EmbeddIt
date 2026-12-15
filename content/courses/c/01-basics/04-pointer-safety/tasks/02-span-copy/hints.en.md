## Direction

Two separate problems: a bounds check without overflow, and the right copy direction on overlap.

## Key idea

Do not write `src + count > len`: the sum can overflow. When all numbers are non-negative, `len - count`
does not overflow, so check `src > len - count`. Direction: if `dst < src`, copy left to right, otherwise
right to left.

## Near solution

`if (!buf || count < 0 || dst < 0 || src < 0 || src > len - count || dst > len - count) return -1;` — then `if (dst < src) for (i = 0; i < count; i++) …; else for (i = count - 1; i >= 0; i--) …`
