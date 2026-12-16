## Direction

Hours, minutes and seconds are division and remainder.

## Key idea

`t / 3600` is hours, `t % 3600 / 60` minutes, `t % 60` seconds.

## Near solution

`printf("%d:%02d:%02d\n", h, m, s);` — `%02d` pads with a zero to two digits.
