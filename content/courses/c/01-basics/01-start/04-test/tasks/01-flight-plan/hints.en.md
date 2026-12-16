## Direction

Split the task into three computations: flight seconds, minutes and seconds, speed in km/h.

## Key idea

For the time everything is integer: `t = d / v`, then `t / 60` and `t % 60`. The speed needs a fraction: `v * 3.6` is already a `double`.

## Near solution

`printf("TIME %d:%02d\n", t / 60, t % 60); printf("SPEED %.1f km/h\n", v * 3.6);`
