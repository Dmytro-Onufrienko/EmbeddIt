---
title: "Clear for takeoff?"
---

## What to do

A drone may take off only if the battery charge is at least 30% **and** the wind is not stronger than 12 m/s. Check both
conditions and print the result of the check as a number.

## Input

One line: two integers separated by a space — the charge b (0 ≤ b ≤ 100) in percent and the wind speed w (0 ≤ w ≤ 40)
in m/s.

## Output

`1` if takeoff is allowed and `0` if not. In C comparisons and `&&` give 1 or 0 by themselves, so the result of the
expression can be printed with `%d`.

## Example explained

The charge 85 ≥ 30 — yes (1), the wind 5 ≤ 12 — yes (1). Both conditions hold, `1 && 1` gives `1`.

## Edge cases

The hidden tests include values exactly at the limit (charge 30, wind 12 — takeoff allowed) and cases where only one of
the conditions holds.
