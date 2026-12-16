---
title: "Latest report"
---

## What to do

The drones of a group send reports in turn: a callsign and the battery charge. The operator asks about one callsign:
show the charge from that drone's **latest** report. Describe a report with the structure
`struct report { char callsign[16]; int battery; }`.

## Input

The first line has the callsign being asked about and the number of reports n (1 ≤ n ≤ 1 000 000), separated by a
space. Then n lines: a callsign and a charge (0 ≤ charge ≤ 100) separated by a space. A callsign is 1 to 15 Latin
letters and digits without spaces; capital and small letters differ.

## Output

The charge from the latest report of the drone asked about. If it sent no report at all, `NOT FOUND`.

## Example explained

The question is about `SOKIL`. Reports: `SOKIL 90`, `KRUK 75`, `SOKIL 64`, `ORLAN 50`. `SOKIL` sent two of them, the
latest says 64. The answer is `64`.

## Edge cases

The hidden tests include a callsign absent from the reports, callsigns that differ only in letter case or by one letter
at the end (`SOKIL` and `SOKIL2`), and a report with charge 0.
