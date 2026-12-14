## Where to start

Trying every pair of ends is O(n²). Look at each element once instead.

## Key idea

The best run that ends at element `i` either starts at `i` or extends the best run that ends at `i - 1`.

## Almost there

Keep `cur = max(a, cur + a)` and `best = max(best, cur)`. Start both from the first element, not from 0. Use `long long`.
