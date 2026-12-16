## Direction

You need an array of k counters, all 0 at the start. `calloc` gives exactly such memory.

## Key idea

Channel `ch` maps to `count[ch - 1]`: channel 1 to element 0, channel k to element k − 1.

## Near solution

`int *count = calloc(k, sizeof *count);`, `count[ch - 1]++` in the loop, then print and `free(count)`.
