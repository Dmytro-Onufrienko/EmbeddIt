---
title: "Telemetry until zero"
---

## What to do

Readings arrive one by one, and the end of the transmission is marked by the number `0`. Count how many readings arrived
and their sum.

## Input

Integers separated by spaces (or newlines). Each reading is from −1000 to 1000 and not zero; the last number is the
marker `0`. Up to 1 000 000 readings; there may be none at all (then the input is just `0`).

## Output

Two integers separated by a space: the number of readings and their sum. The marker `0` is not a reading and is not
counted.

## Example explained

Before the marker came 5, −2 and 10: that is 3 readings, sum 5 − 2 + 10 = 13. The answer is `3 13`.

## Edge cases

The hidden tests include only negative readings and exactly one reading.
