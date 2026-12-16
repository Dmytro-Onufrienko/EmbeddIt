## Direction

Substitute the arguments into the macro by hand and look at what the compiler got: `10 - a > b ? a : b`.

## Key idea

`&` binds weaker than `>`, and `?:` is one of the weakest. Every parameter goes in parentheses, and so does the whole expression.

## Near solution

`#define MAX(a, b) ((a) > (b) ? (a) : (b))`
