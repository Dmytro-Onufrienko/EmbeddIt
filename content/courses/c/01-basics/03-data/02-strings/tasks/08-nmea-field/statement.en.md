---
title: "NMEA field"
---

## What to do

To get the latitude or the satellite count out of a GPS line you need the k-th field, with fields separated by
commas. Empty fields (`,,`) count too: they mean "no data". Copy the field into a buffer of a given size without
going past its end.

## What is given

```c
void nmea_field(const char s[], int k, char out[], int cap);
```

Field 0 runs from the start of the line to the first comma. Store field k in `out`, cut to `cap - 1` characters,
and always add `'\0'`. If there are fewer than k + 1 fields, `out` must be an empty string. The hidden program reads the lines, calls your function and prints the result. Write only the function.

## Input

The first line is q (1 ≤ q ≤ 100 000). Then for each query a line `k cap` (0 ≤ k ≤ 50, 1 ≤ cap ≤ 64) and an
NMEA line of up to 200 characters.

## Output

For each query — `[` + the contents of `out` + `]`.

## Example explained

`GPGGA,123519,4807.038,N,,1`: field 2 is `4807.038`, field 4 is empty, field 9 does not exist, also empty.
Field 2 with cap = 5 is `4807` (4 characters and `'\0'`).

## Edge cases

Consecutive empty fields, an empty last field, cap = 1 (only `'\0'`), a field longer than the buffer, k larger
than the number of fields.
