## Direction

Check the first character, then move `s` forward while it is a digit, accumulating the number.

## Key idea

`s` is a local copy of the pointer: you may move it. After the loop `s` already points to the first
non-digit — that is the result. Write `*out` only once the number has been read.

## Near solution

`if (*s < '0' || *s > '9') return NULL; unsigned v = 0; while (*s >= '0' && *s <= '9') v = v * 10 + (unsigned)(*s++ - '0'); *out = v; return s;`
