---
title: "GPS packets"
---

## What to do

A drone sends packets: a flag byte and an altitude value. The map needs only the packets with a GPS fix (bit 3) and
without low battery (bit 5). How many packets will arrive is not known in advance: collect the good ones in a dynamic
array that grows with `realloc`, and print them from the newest to the oldest.

## Input

From 0 to 10⁶ lines until the end of input. Each line is a flag byte in hexadecimal (from `0` to `ff`) and an integer
value from −1000 to 1000.

## Output

The first line is the number of good packets. The second is their values separated by spaces, starting with the last
one that arrived (an empty line if there are none).

## Example explained

`8` is binary `0000 1000`: bit 3 is set, bit 5 is not, the packet is good. `28` has both bit 3 and bit 5 — low battery,
the packet is dropped. `1` does not have bit 3. `0c` has bit 3 without bit 5. The good values are 120 and 150; printed
from the newest: `150 120`.

## Edge cases

Empty input, no good packets, all packets good (the array must grow several times), flags `ff` (both GPS and low
battery).
