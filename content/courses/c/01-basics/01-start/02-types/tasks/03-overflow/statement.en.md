---
title: "Counter overflow"
---

## What to do

An on-board counter has type `int16_t`: it holds values from −32768 to 32767. Readings are added one by one to the
counter, which starts at 0. Find the first reading after which the sum would leave these bounds.

## Input

The first line is an integer n (1 ≤ n ≤ 100 000), the number of readings. The second line has n integers separated by
spaces, each from −2000 to 2000.

## Output

The number (counting from 1) of the first reading after which the sum is greater than 32767 or less than −32768. If the
sum always stays within bounds — the word `none`.

## Example explained

The running sums are 30000, 32000, 33000. The third one is already greater than 32767, so the answer is `3`.

## Edge cases

The hidden tests include going below the lower bound (a negative sum) and a sum exactly equal to 32767 (still within
bounds).
