---
title: "Files"
summary: "fopen and fclose, text and binary modes, fprintf, fscanf, fgets, error checks"
---

## The problem

A flight log has to survive a power-off, and the configuration has to be read at startup. For this data is written to
a file and read from it. The functions are the same as for the console, only with a `FILE *`.

## Minimal example

```c run
#include <stdio.h>

int main(void) {
    FILE *f = fopen("flight.log", "w");
    if (!f) return 1;
    for (int t = 0; t < 3; t++) fprintf(f, "%d %d\n", t, 100 + t * 5);
    fclose(f);

    f = fopen("flight.log", "r");
    if (!f) return 1;
    int t, alt;
    while (fscanf(f, "%d %d", &t, &alt) == 2) printf("t=%d alt=%d\n", t, alt);
    fclose(f);
    return 0;
}
```

```output
t=0 alt=100
t=1 alt=105
t=2 alt=110
```

## How it works

- `fopen(path, mode)`: `"r"` — read, `"w"` — write from scratch, `"a"` — append to the end; `"rb"`/`"wb"` — binary
  modes (no line-ending conversion on Windows). If it cannot open, it returns `NULL`.
- `fprintf(f, …)`, `fscanf(f, …)`, `fgets(buf, size, f)`, `fgetc(f)` — like the console versions. `fgetc` returns
  `int` to tell `EOF` apart from any byte.
- Writing is buffered: data reaches the file on `fflush(f)` or `fclose(f)`. Without `fclose` the last data can be
  lost, and the number of files open at once is limited.
- `fread`/`fwrite` write bytes as they are — for binary formats.

## What breaks and why

The file may be missing, the disk may be full or read-only. The result of `fopen` is always checked:

```c run
#include <stdio.h>

int main(void) {
    FILE *f = fopen("missing.log", "r");
    if (f == NULL) {
        printf("cannot open\n");
        return 0;
    }
    fclose(f);
    return 0;
}
```

```output
cannot open
```

## Common mistakes

- Not checking `fopen` for `NULL` — and crashing on the first `fprintf`.
- Forgetting `fclose`: the data stays in the buffer.
- A `while (!feof(f))` loop — `feof` becomes true only **after** a failed read; check the result of the read itself.
- `char c = fgetc(f)` — `EOF` does not fit in a `char` unambiguously; an `int` is needed.

## Summary

`fopen` → check for `NULL` → read/write checking each result → `fclose`. Writing is buffered until `fflush` or
`fclose`.
