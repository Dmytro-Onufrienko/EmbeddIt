---
title: "Flight time"
---

## What to do

The flight timer counts seconds, but the report needs hours, minutes and seconds. Convert.

## Input

One integer t (0 ≤ t ≤ 1 000 000) — the flight duration in seconds.

## Output

A line `hours:minutes:seconds`. Hours without zero padding, minutes and seconds always two digits (`05`, not `5`).

## Example explained

3725 s = 1 hour (3600 s) + 125 s; 125 s = 2 minutes + 5 s. The answer is `1:02:05`.

## Edge cases

The hidden tests include 0 seconds and the largest t, with more than 24 hours.
