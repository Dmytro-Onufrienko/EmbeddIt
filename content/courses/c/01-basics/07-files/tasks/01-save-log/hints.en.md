## Direction

`fopen(path, "w")`, a loop with `fprintf(f, "%d\n", a[i])`, `fclose`.

## Key idea

Without `fclose` the data may stay in the buffer, and the program reading the file will find it empty.

## Near solution

`FILE *f = fopen(path, "w"); if (!f) return -1; for (…) fprintf(f, "%d\n", a[i]); fclose(f); return 0;`
