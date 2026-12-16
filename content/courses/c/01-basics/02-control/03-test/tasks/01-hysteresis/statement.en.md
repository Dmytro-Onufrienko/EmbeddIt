---
title: "Alarm with hysteresis"
---

## What to do

The motor overheat alarm must not flicker when the temperature hovers around the threshold. So it has two thresholds:
it turns on when the temperature becomes **higher** than the upper threshold hi and turns off only when it becomes
**lower** than the lower threshold lo. Between the thresholds the alarm stays in whatever state it was in. At the start
the alarm is off. Count how many times it turned on.

## Input

The first line has three integers: lo, hi (0 ≤ lo < hi ≤ 1000) and the number of readings n (1 ≤ n ≤ 1 000 000). The
second line has n integer temperature readings separated by spaces, each from 0 to 1000.

## Output

One integer: how many times the alarm went from off to on.

## Example explained

lo = 40, hi = 60, readings `50 65 55 62 35 70`. 50 — the alarm is off. 65 > 60 — it turns on (once). 55 and 62 — it is
already on, nothing went below 40. 35 < 40 — it turns off. 70 > 60 — it turns on a second time. The answer is `2`.

## Edge cases

The hidden tests include readings equal to the thresholds (equality does not change the state), swings between the
thresholds and no turn-on at all.
