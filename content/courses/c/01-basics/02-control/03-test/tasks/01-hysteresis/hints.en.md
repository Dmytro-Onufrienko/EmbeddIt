## Direction

Keep the alarm state in a variable (0 or 1) and change it only by the rules in the statement.

## Key idea

What a reading does depends on the state: an off alarm looks only at hi, an on alarm only at lo. Increase the counter only at the moment it turns on.

## Near solution

`if (!on && t > hi) { on = 1; count++; } else if (on && t < lo) { on = 0; }`
