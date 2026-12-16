---
title: "Flight plan"
---

## What to do

A drone has to fly d metres at a constant speed of v m/s. The flight plan needs two lines: the time in minutes and
seconds and the speed in km/h.

## Input

One line: two integers separated by a space — the distance d (1 ≤ d ≤ 1 000 000) in metres and the speed v
(1 ≤ v ≤ 100) in m/s.

## Output

Two lines:

1. `TIME m:ss` — the flight time t = d / v in whole seconds (the fraction is dropped), written as minutes, a colon and
   the seconds with two digits (`%02d`). Minutes may exceed 59 — hours are not split out.
2. `SPEED x km/h` — the speed in km/h (1 m/s = 3.6 km/h) with one digit after the point.

## Example explained

1500 / 7 = 214 whole seconds (214.28… — the fraction is dropped). 214 / 60 = 3 minutes, 214 % 60 = 34 seconds:
`TIME 3:34`. The speed is 7 · 3.6 = 25.2 km/h: `SPEED 25.2 km/h`.

## Edge cases

The hidden tests include a flight shorter than a minute, seconds below 10 (a leading zero is needed) and the longest
flight.
