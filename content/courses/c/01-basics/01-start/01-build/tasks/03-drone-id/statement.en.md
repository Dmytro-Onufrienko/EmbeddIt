---
title: "Drone number"
---

## What to do

Every drone in a group has a number. Read the number and report that this drone is ready: print `DRONE`, the number,
a colon and `READY`.

## Input

One integer n (1 ≤ n ≤ 9999), the drone number.

## Output

One line `DRONE n: READY` with the number read in place of `n`. One space between `DRONE` and the number, one space
after the colon.

## Example explained

The number read is 7, so the program prints `DRONE 7: READY`. `scanf("%d", &n)` reads the number, and `printf` puts it
into the text through `%d`.

## Edge cases

The hidden tests include the smallest number 1 and the largest 9999.
