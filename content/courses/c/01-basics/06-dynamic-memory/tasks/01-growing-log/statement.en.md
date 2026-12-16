---
title: "A log of unknown length"
---

## What to do

Readings arrive until the end of input, and how many there will be is not known in advance. Store them in a dynamic
array that grows with `realloc`, and print them in reverse order.

## Input

From 0 to 10⁶ integers separated by spaces, each from −1000 to 1000. The count is not given anywhere: read until the
end of input.

## Output

One line: the same numbers in reverse order separated by spaces. If there are no numbers — an empty line.

## Example explained

The input is `1 2 3`. 3 arrived last, so it comes first in the answer: `3 2 1`.

## Edge cases

The hidden tests include a single number and a completely empty input.
