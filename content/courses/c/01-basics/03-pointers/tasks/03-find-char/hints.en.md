## Direction

Move the pointer along the string: `s++` until you find `c` or the end.

## Key idea

The loop can end for two reasons. After it, check which one: at `'\0'` return `NULL`, not a pointer to the zero.

## Near solution

`for (; *s != '\0'; s++) if (*s == c) return s; return NULL;`
