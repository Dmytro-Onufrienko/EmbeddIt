---
title: "Saving a log"
---

## What to do

The log has to survive a power-off, so readings are written to a file. The function `save_log` writes n numbers into
the text file `path`, one per line, and returns 0. If the file cannot be opened, it returns −1.

## What is given

```c
int save_log(const char *path, const int *a, int n);
```

A hidden program reads the path and the readings, calls your function and prints its result. If the result is 0, it
opens the file itself, counts the lines and the sum of the numbers in it and prints them. You do not read anything
from the keyboard.

## Input

The hidden program reads the first line — the file path and n (0 ≤ n ≤ 10⁶), and the second — n integers, each from
−1000 to 1000. The path may lead into a folder that does not exist: then `fopen` returns `NULL`.

## Output

A line with the function's result. If it is 0 — one more line: the number of lines in the file and the sum of the
numbers, separated by a space.

## Example explained

The function wrote `5`, `-2` and `10` into three lines of `log.txt` and returned 0. The program read the file:
3 lines, the sum is 5 − 2 + 10 = 13.

## Edge cases

A path into a missing folder (answer −1) and n = 0 (an empty file: `0 0`). The file must be closed, otherwise the data
stays in the buffer and the program does not see it.
