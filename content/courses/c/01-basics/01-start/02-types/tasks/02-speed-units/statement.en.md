---
title: "Units"
---

## What to do

Navigation gives the drone's speed in km/h, but the autopilot works in m/s. Convert the speed:
1 km/h = 1000 m / 3600 s.

## Input

One real number — the speed in km/h, from 0 to 1000 (it may have a fractional part, for example `72.5`).

## Output

The speed in m/s with two digits after the decimal point (`%.2f`).

## Example explained

72.5 km/h · 1000 / 3600 = 20.1388… m/s, with two digits — `20.14`.

## Edge cases

The hidden tests include zero speed and a large whole-number speed.
