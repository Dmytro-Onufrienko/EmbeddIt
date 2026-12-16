---
title: "The largest value in a file"
---

## What to do

After the flight the altitudes are written to a file, one number per line. Write a function `file_max` that reads all
numbers from the file `path`, writes the largest one into `*max` and returns how many numbers it read. If the file
cannot be opened, return −1.

## What is given

```c
int file_max(const char *path, int *max);
```

A hidden program creates the file `readings.txt` when needed, calls your function with this name and prints the
result. If there are no numbers (the result is 0), you may leave `*max` unchanged. You do not read anything from the
keyboard.

## Input

The hidden program reads the first line: `1` — create the file, `0` — do not create it (then there is no file). After
`1` the rest of the input is written to `readings.txt` as is: up to 10⁶ integers from −10⁶ to 10⁶ separated by spaces
or line breaks.

## Output

If the result is greater than 0 — the count of numbers and the largest of them separated by a space. Otherwise only
the result (0 or −1).

## Example explained

The file holds three numbers: 120, 135 and 90. 3 were read, the largest is 135, so the answer is `3 135`.

## Edge cases

An empty file (0), no file (−1), all numbers negative, the last number without a line break after it. A
`while (!feof(f))` loop gives an extra "read" number here: check the result of `fscanf` itself.
