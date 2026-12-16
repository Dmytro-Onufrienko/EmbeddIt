## Direction

Keep a pointer, a count and a capacity. When the count reaches the capacity — grow.

## Key idea

Double the capacity: then copying is O(n) in total. Growing by 1 gives O(n²). Put the result of `realloc` into a temporary.

## Near solution

Print with `for (size_t i = count; i > 0; i--)` and `data[i - 1]`: with an unsigned `i` the loop `i >= 0` would never end, and `count - 1` with `count == 0` is a huge number.
