## Direction

The pattern from the files lesson: `fopen` → check `NULL` → read pairs while `fscanf(f, "%d %d", &bit, &state) == 2` → `fclose`.

## Key idea

Turning on is `*flags |= 1u << bit`, turning off is `*flags &= ~(1u << bit)`. It must be `1u`: `1 << 31` on an `int` is undefined behaviour. `^=` will not do, it toggles.

## Near solution

In the loop: `if (state) *flags |= 1u << bit; else *flags &= ~(1u << bit); lines++;`, after the loop `fclose(f); return lines;`.
