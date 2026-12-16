## Direction

Read numbers in a loop until 0 comes.

## Key idea

The count is unknown in advance — a `while` that checks the value read.

## Near solution

`while (scanf("%d", &x) == 1 && x != 0) { count++; sum += x; }` — a sum up to 10⁹ fits in `long long` with room to spare.
