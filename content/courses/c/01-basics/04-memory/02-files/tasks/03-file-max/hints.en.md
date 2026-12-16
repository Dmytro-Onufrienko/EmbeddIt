## Direction

`fopen` → check for `NULL` → read loop → `fclose`.

## Key idea

Read while `fscanf(f, "%d", &v) == 1`. The first number read becomes the maximum at once — then negative numbers work too.

## Near solution

`while (fscanf(f, "%d", &v) == 1) { if (count == 0 || v > *max) *max = v; count++; }`, then `fclose(f); return count;`.
