---
title: "Filter out weak signals"
---

## What to do

All readings weaker than the threshold have to be removed from the buffer, right inside the same array with no second
buffer, because memory on the board is scarce. The order of the remaining readings is kept. The function returns how
many readings are left.

## What is given

```c
int remove_below(int *a, int n, int threshold);
```

The hidden program reads the array, calls the function and then prints the returned length m and the first m elements
of the array. You do not need to read anything from the keyboard — write only the function.

## Input

The function receives an array `a` of n integers (0 ≤ n ≤ 100 000), each from −1000 to 1000, and a threshold
`threshold` (−1000 ≤ threshold ≤ 1000). The hidden program reads n and the threshold from the first line and the n
numbers from the second.

## Output

The function moves the elements not less than the threshold to the start of the array in the same order and returns
their count m. What remains in the array after position m does not matter. The program prints m and, on the next line,
the first m elements separated by spaces (an empty line if m = 0).

## Example explained

Threshold 10, array `5 12 3 10 40 7`. Not less than 10: `12 10 40`, three of them. The output is `3`, then `12 10 40`.

## Edge cases

The hidden tests include several weak readings in a row, all readings weak (m = 0), no weak readings, an empty array and
a reading equal to the threshold (it stays).
