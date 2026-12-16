The nested `while` does not make the algorithm quadratic: every character is visited exactly once, so
O(n) in total. RLE compresses long runs well and varied data badly (twice as long here). That is why real protocols
add a "compressed / not" flag or encode only runs of 3 or more. The typical mistakes are forgetting the last run
(the loop ended without writing it) and writing the length as one digit `'0' + count`, which breaks at 10.
