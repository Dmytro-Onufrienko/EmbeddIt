---
title: "NMEA checksum"
---

## What to do

A GPS receiver sends NMEA lines: `$`, the data, `*` and two hex digits of the checksum — the XOR of all bytes
between `$` and `*`. A line with a corrupted byte must be dropped, or the autopilot gets wrong coordinates. Write a
function that checks the format and the sum.

## What is given

```c
int nmea_valid(const char s[]);   /* 1 — valid, 0 — reject */
```

The hidden program reads the lines, calls your function and prints the result. Write only the function.

## Input

The first line is the number of lines q (1 ≤ q ≤ 100 000), then q lines of up to 200 characters (no
spaces).

## Output

`ok` or `bad` for each line. A line is valid if: it starts with `$`; a `*` follows; after `*` there are exactly
two hex digits (upper or lower case) and nothing else; and they equal the XOR of the bytes between `$` and `*`.

## Example explained

`$GPGGA,123519,4807.038,N,01131.000,E,1,08,0.9,545.4,M,46.9,M,,*47` — the XOR of the bytes from `G` to the last comma is 0x47, so `ok`. Change one digit in the data
and the sum no longer matches — `bad`.

## Edge cases

Checksum digits in lower case (`*4a`) are valid. No `*`, one digit after `*`, extra characters after the sum, a
non-hex digit, empty data (`$*00`).
