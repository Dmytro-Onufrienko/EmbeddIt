## Direction

`sizeof` of an array gives its size in bytes, and `sizeof` of one element gives the element size.

## Key idea

The element count is the array size divided by the element size. The whole expression and the parameter go in parentheses.

## Near solution

`#define COUNT_OF(a) (sizeof(a) / sizeof((a)[0]))` between the include guard lines.
