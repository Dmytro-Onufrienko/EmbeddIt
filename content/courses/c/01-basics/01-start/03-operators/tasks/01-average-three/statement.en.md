---
title: "Average of three readings"
---

## What to do

A sensor took three measurements. Print their average without losing the fractional part.

## Input

One line: three integers separated by spaces, each from −1 000 000 to 1 000 000.

## Output

The arithmetic mean with two digits after the decimal point (`%.2f`).

## Example explained

(1 + 2 + 2) / 3 = 5 / 3 = 1.666…, with two digits — `1.67`. Integer division `5 / 3` would give `1`, and the answer
would be `1.00`.

## Edge cases

The hidden tests include negative measurements and the largest allowed ones.
