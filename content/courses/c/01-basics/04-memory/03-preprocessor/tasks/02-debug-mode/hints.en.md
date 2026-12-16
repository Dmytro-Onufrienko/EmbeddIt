## Direction

`#ifdef DEBUG` … `#else` … `#endif` with two definitions of `LOG`.

## Key idea

The empty version is `((void)0)`: it is an expression, so `LOG(m);` stays a valid statement. Braces `{ … }` in the macro break `if … else` because of the semicolon after them.

## Near solution

`#define LOG(msg) printf("[debug] %s\n", (msg))` in the `DEBUG` branch and `#define LOG(msg) ((void)0)` in the other.
