## Direction

Keep the current minimum and maximum and update them for each number.

## Key idea

Start from the first number, not 0: if all numbers are negative, a maximum of 0 would be wrong.

## Near solution

Read the first number into `lo` and `hi`, then in the loop `if (x < lo) lo = x; if (x > hi) hi = x;`.
