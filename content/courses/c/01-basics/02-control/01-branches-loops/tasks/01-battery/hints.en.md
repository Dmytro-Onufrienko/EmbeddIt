## Direction

An `if … else if … else` chain checks the limits in order.

## Key idea

Check from the highest limit down: then each condition is a single comparison.

## Near solution

`if (mv >= 4100) puts("full"); else if (mv >= 3700) puts("normal"); …`
