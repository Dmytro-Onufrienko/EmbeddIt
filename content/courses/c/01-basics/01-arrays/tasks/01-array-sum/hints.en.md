## Where to start

Go over the array once and add each element to a running total.

## Key idea

Two `int` values can overflow when added. Keep the total in a wider type.

## Almost there

Declare `long long s = 0;`, add `a[i]` for every `i` from `0` to `n - 1`, return `s`.
