---
title: "Telemetry processor"
---

## What to do

A ground station received a telemetry log. Drop the corrupted lines, compute for every sensor the number of readings,
the minimum, the maximum and the mean, and return a report sorted by sensor ID.

## What is given

In the file `telemetry.c` implement the function from `telemetry.h`:

```c
typedef struct {
    int id;       /* sensor ID */
    int count;    /* number of correct readings */
    int min, max; /* smallest and largest value */
    double avg;   /* mean value */
} SensorStats;

int analyze(char *const lines[], int n, SensorStats *out, int *rejected);
```

The function parses n lines, writes the number of corrupted ones into `*rejected` and the statistics of every sensor,
**sorted by ID**, into `out`. It returns the number of sensors (or −1 when memory runs out). The array `out` already
has room for n elements. Expected complexity is O(n log n) in time and O(n) in memory.

A hidden program reads the log into an array of lines itself (without `'\n'`), calls the function and prints the
report. You do not read anything from the keyboard.

## Input

The hidden program reads up to 10⁶ lines until the end of input, each up to 100 characters. A line is **correct** if
it holds exactly three integers `ID TIME VALUE` and nothing else, `ID > 0`, `TIME ≥ 0`, and the value is from −100000
to 100000. All other lines are corrupted.

## Output

The first line is `bad K`, where K is the number of corrupted lines. Then one line per sensor in increasing ID order:
`ID count min max mean`, the mean with two decimals.

## Example explained

The line `oops` is corrupted: `bad 1`. Sensor 3 has the values −5 and 15: minimum −5, maximum 15, mean 5.00.
Sensor 7 has 20 and 30, mean 25.00. Sensor 3 comes first because its ID is smaller, although it appeared later in the
log.

## Edge cases

An empty log (`bad 0` and nothing else); lines with two or four numbers, with extra characters after a number, with
`ID = 0`, a negative time or a value out of range; a value of exactly −100000; several sensors with one reading each.
