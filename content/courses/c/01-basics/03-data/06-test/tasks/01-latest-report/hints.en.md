## Direction

No array of all reports is needed: read the reports one at a time and remember the charge from the most recent matching one.

## Key idea

Strings are compared with `strcmp(a, b) == 0`, not `a == b` (`==` compares the arrays' addresses and always says "not equal"). Read callsigns with a width limit `%15s` so you never overrun the array. A separate "found" flag tells "no reports" apart from a charge of 0.

## Near solution

`if (strcmp(r.callsign, target) == 0) { found = 1; battery = r.battery; }` — and at the end `found ? charge : NOT FOUND`.
