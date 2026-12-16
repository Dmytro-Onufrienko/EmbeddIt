---
title: "Channel counters"
---

## What to do

A receiver listens to k radio channels numbered 1 to k and records the channel of every event. Count how many events
there were on each channel. The number of channels is known only at run time, so allocate the counters with
`calloc`.

## Input

The first line is n and k (0 ≤ n ≤ 10⁶, 1 ≤ k ≤ 10⁵). The second is n channel numbers separated by spaces, each from
1 to k.

## Output

One line: k numbers separated by spaces — the number of events on channel 1, on channel 2 and so on up to channel k.

## Example explained

There are 3 channels and 5 events: `1 3 3 2 3`. Channel 1 occurred once, channel 2 once, channel 3 three times:
`1 1 3`.

## Edge cases

No events (all counters are 0), a single channel, events on the last channel k. Channel numbers start at 1 and array
indices at 0: writing to `count[k]` goes past the allocated memory, and the check notices it.
