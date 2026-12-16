## Direction

A copy is new memory. Returning `s` returns the same string.

## Key idea

The size is `strlen(s) + 1`: room for `'\0'`.

## Near solution

`size_t n = strlen(s) + 1; char *copy = malloc(n); if (copy) memcpy(copy, s, n); return copy;`
