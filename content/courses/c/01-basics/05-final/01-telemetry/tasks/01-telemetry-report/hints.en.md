## Direction

Three steps: parse the lines into an array of structures `{ id, time, value }` (dynamic memory), sort it by ID with `qsort`, then walk it once and collect the statistics of each group of equal IDs.

## Key idea

Checking a line: `sscanf(line, "%d %d %d %c", &id, &time, &value, &extra) == 3`: the trailing `%c` catches extra characters and a fourth number. After sorting, the records of one sensor stand next to each other.

## Near solution

Looking up each ID in the statistics array for every line is O(n²). Sorting the records plus one pass is O(n log n). Keep the sum for the mean in `long long`, the mean is `(double)sum / count`.
