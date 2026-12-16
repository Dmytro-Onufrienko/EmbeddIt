---
title: "Battery charge"
---

## What to do

Determine the battery state from its voltage so the drone returns to base in time.

## Input

One integer — the voltage in millivolts, from 0 to 5000.

## Output

One word:

- `full` — 4100 mV and above;
- `normal` — from 3700 to 4099;
- `low` — from 3400 to 3699;
- `critical` — below 3400.

## Example explained

3850 is at least 3700 and at most 4099, so the state is `normal`.

## Edge cases

The hidden tests check exactly the boundaries: 3399, 3400, 3700, 4100.
