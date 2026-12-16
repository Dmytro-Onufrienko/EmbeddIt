## Direction

Check the low bit `x & 1` and shift the number right until it becomes zero.

## Key idea

The shift has to be unsigned. If `x` is turned into an `int`, a number with bit 31 becomes negative, `>>` drags in ones from the left, and the loop never ends.

## Near solution

`int c = 0; while (x) { c += x & 1u; x >>= 1; } return c;` A faster version: `x &= x - 1` clears the lowest one bit per step.
