---
title: "Counting lines"
---

## What to do

Count the records in a log: the function `count_lines` returns the number of lines in the text file `path`, or −1
when the file cannot be opened. The file may be large: do not read it into memory whole.

## What is given

```c
long count_lines(const char *path);
```

A hidden program creates the file `journal.txt` when needed, calls your function with that name and prints the
result. You do not read anything from the keyboard.

## Input

The hidden program reads the first line: `1` — create the file, `0` — do not (then there is no file). After `1`, the
rest of the input is written into `journal.txt` as is — up to 10⁶ lines.

## Output

One number — the function's result.

## Example explained

The file is created from two lines `ok`, each ending with a newline. There are 2 lines.

## Edge cases

The last line may not end with `'\n'` — it counts too. An empty file has 0 lines. No file — −1.
