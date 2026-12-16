## Direction

The answer is between 0 and 4294967295, and r² ≤ x holds for every r up to the answer and fails after it.
That is a binary search on the answer.

## Key idea

Search: `lo = 0, hi = 4294967295`; take the middle and check whether `mid * mid <= x`. Careful: with `hi = x`,
`mid * mid` overflows; either cap `hi` at 4294967295 or compare `mid <= x / mid` (for mid > 0). About 32 steps per query.

## Near solution

`lo = 0; hi = 4294967295; while (lo < hi) { mid = lo + (hi - lo + 1) / 2; if (mid <= x / mid) lo = mid; else hi = mid - 1; } return lo;`
