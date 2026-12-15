---
title: "Duplicates in place"
---

## What to do

A log of packet ids is sorted, but the receiver got some packets several times. Remove the repeats **in
place**: the unique values must end up at the start of the array in the same order. No second array.

## What is given

```c
int dedupe(int *a, int n);
```

Returns the number of unique values k; after the call `a[0..k-1]` holds them. What lies after does not matter.
The hidden program reads the input, calls your function and prints the result. Write only the function.

## Input

1 ≤ n ≤ 100 000, the array is sorted in non-decreasing order, values from −10⁹ to 10⁹. The program reads n and n
numbers.

## Output

The first line is k, the second the k unique values separated by spaces.

## Example explained

1 1 2 3 3 3 7 → k = 4, the array starts with 1 2 3 7.

## Edge cases

All values equal (k = 1), all different (the array does not change), n = 1, repeats at the very start and
end.
