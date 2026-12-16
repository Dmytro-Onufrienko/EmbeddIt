---
title: "Battery energy"
---

## What to do

A drone battery is made of c identical cells, each with a voltage of u millivolts and a capacity of q mAh. The battery's
energy in watt-hours is c · u · q / 1 000 000. Compute it.

## Input

One line: three integers separated by spaces — the number of cells c (1 ≤ c ≤ 12), the cell voltage u
(3000 ≤ u ≤ 4200) in mV and the capacity q (100 ≤ q ≤ 50 000) in mAh.

## Output

The line `ENERGY x Wh`, where x is the energy with two digits after the point.

## Example explained

4 · 3700 · 5000 = 74 000 000, divided by 1 000 000 that is 74 Wh: `ENERGY 74.00 Wh`.

## Edge cases

The hidden tests include the largest battery: 12 · 4200 · 50 000 = 2 520 000 000, which is more than the largest `int`
(2 147 483 647). The product has to be computed in a type it fits into.
