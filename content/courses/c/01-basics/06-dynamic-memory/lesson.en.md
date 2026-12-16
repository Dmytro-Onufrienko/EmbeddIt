---
title: "Dynamic memory"
summary: "malloc, calloc, realloc, free; checking NULL; leaks, double free, use-after-free"
---

## The problem

How many readings a flight produces is not known in advance. A fixed-size array is either too small or wastes memory.
Dynamic memory (the heap) is allocated while the program runs, as much as needed, and freed when no longer needed.

## Minimal example

```c run
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int cap = 2, count = 0;
    int *data = malloc(cap * sizeof *data);
    if (!data) return 1;
    for (int v = 10; v <= 50; v += 10) {
        if (count == cap) {
            int *bigger = realloc(data, 2 * cap * sizeof *data);
            if (!bigger) { free(data); return 1; }
            data = bigger;
            cap *= 2;
            printf("grown to %d\n", cap);
        }
        data[count++] = v;
    }
    for (int i = 0; i < count; i++) printf(i ? " %d" : "%d", data[i]);
    printf("\n");
    free(data);
    return 0;
}
```

```output
grown to 4
grown to 8
10 20 30 40 50
```

## How it works

- `malloc(bytes)` returns a pointer to a new block, or `NULL` when there is no memory. The contents are garbage.
- `calloc(count, size)` does the same but fills it with zeros.
- `realloc(p, new_bytes)` changes the size, keeping the contents; it may move the data to a new address. Put the
  result into a temporary: if `realloc` returns `NULL`, the old block stays valid and must be freed.
- Doubling the capacity costs O(1) per append on average; growing by 1 costs O(n) for each.
- `free(p)` gives the memory back. Every `malloc` gets exactly one `free`.
- `sizeof *data` instead of `sizeof(int)` — the size stays right even if the pointer type changes.

## What breaks and why

After `free` the pointer still holds the old address, but the memory belongs to someone else:

```c fragment
free(data);
data[0] = 1;      /* use-after-free: undefined behaviour */
free(data);       /* double free: corrupts the allocator */
```

AddressSanitizer catches both (`heap-use-after-free`, `double-free`), as well as leaks — memory that was never freed.
A useful habit: `free(data); data = NULL;`.

## Where data lives

| Region | What is there | Who frees it | On the STM32F072 |
|---|---|---|---|
| Stack | local variables, parameters, return addresses | automatic, on function exit | part of 16 KB of RAM, usually 1–2 KB |
| Static (`.data`/`.bss`) | global and `static` variables | nobody: they live the whole program | the rest of RAM |
| Heap | everything from `malloc` | you, by calling `free` | whatever is left, if a heap is enabled at all |
| Flash | code, string literals, `static const` tables | — | 128 KB, read-only |

The stack and the heap grow toward each other. On a PC a stack overflow crashes with a message; on a
microcontroller without memory protection the stack silently overwrites the heap or static variables.

## Who frees: ownership

Every allocated region has an **owner**: the code obliged to free it. The most reliable scheme is a pair of
"create / destroy" functions around a struct and a clear comment saying who the owner is:

```c run
#include <stdio.h>
#include <stdlib.h>

typedef struct {
    int *data;
    int len, cap;
} IntBuf;

/* Returns 0 on success. The caller owns the buffer and must call buf_free. */
int buf_init(IntBuf *b, int cap) {
    b->data = malloc((size_t)cap * sizeof *b->data);
    b->len = 0;
    b->cap = b->data ? cap : 0;
    return b->data ? 0 : -1;
}

int buf_push(IntBuf *b, int v) {
    if (b->len == b->cap) return -1;          /* fixed capacity: no hidden realloc */
    b->data[b->len++] = v;
    return 0;
}

void buf_free(IntBuf *b) {
    free(b->data);
    b->data = NULL;                           /* a second buf_free is now harmless */
    b->len = b->cap = 0;
}

int main(void) {
    IntBuf b;
    if (buf_init(&b, 3) != 0) return 1;
    for (int v = 10; v <= 40; v += 10)
        printf("push %d: %s\n", v, buf_push(&b, v) == 0 ? "ok" : "full");
    buf_free(&b);
    buf_free(&b);
    printf("len after free: %d\n", b.len);
    return 0;
}
```

```output
push 10: ok
push 20: ok
push 30: ok
push 40: full
len after free: 0
```

After `free` the pointer is set to `NULL`, so destroying twice is safe. In C++ this pair is automated by
destructors and `std::unique_ptr` — "one owner", as the Google Style Guide recommends.

## Cleaning up on failure

If a function allocates several resources and one allocation fails, what was already allocated must be freed.
`free(NULL)` does nothing, so all pointers can be freed together without separate checks:

```c run
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Copies src into two new buffers; on any failure frees what was allocated. */
int make_copies(const char *src, char **a, char **b) {
    size_t n = strlen(src) + 1;
    char *x = malloc(n);
    char *y = malloc(n);
    if (x == NULL || y == NULL) {
        free(x);                  /* free(NULL) does nothing, so no extra checks */
        free(y);
        return -1;
    }
    memcpy(x, src, n);
    memcpy(y, src, n);
    *a = x;
    *b = y;
    return 0;
}

int main(void) {
    char *a, *b;
    if (make_copies("telemetry", &a, &b) != 0) return 1;
    b[0] = 'T';
    printf("%s %s\n", a, b);
    free(a);
    free(b);
    return 0;
}
```

```output
telemetry Telemetry
```

`char **a` is an output parameter of pointer type: the function returns the address of the new region through it.
The Linux kernel writes such cleanup with `goto cleanup`, but the NASA rules forbid `goto`, so critical code picks a
structure like this one.

## Size overflow

The size often comes from outside, and the multiplication `n * sizeof` can overflow: `malloc` allocates a few bytes
and the program writes megabytes.

```c fragment
size_t n = count_from_packet;
int *p = malloc(n * sizeof *p);            /* n * 4 can wrap around: a tiny buffer, then a huge write */
int *q = calloc(n, sizeof *q);             /* calloc checks the multiplication itself */
if (n > SIZE_MAX / sizeof *p) return -1;   /* or check it before malloc */
```

This is SEI CERT MEM35-C: "allocate sufficient memory for an object". `calloc` checks the multiplication itself and
returns `NULL`.

## NASA rule 3: no heap after initialization

Power of Ten forbids dynamic memory allocation after initialization. The reasons:

- **Fragmentation.** After thousands of `malloc`/`free` calls, free memory breaks into small pieces, and a 1 KB
  request fails although 4 KB are free. It does not depend on the launch: the failure appears after hours of flight.
- **Unpredictable time.** `malloc` searches for a free block, and that search has no bound. A control loop with a
  1 ms period cannot afford it.
- **No plan for `NULL`.** What should an autopilot do if memory runs out in the middle of a maneuver?

So embedded code allocates everything at startup (static arrays, or `malloc` only in `init`) and then uses
**fixed-size block pools** and **arenas** — both are in this topic's tasks. Their operations are O(1) and do not
fragment memory.

## Common mistakes

- `p = realloc(p, …)` — if it returns `NULL`, the old address is lost, and that is a leak.
- No `NULL` check after `malloc`.

## Summary

The heap is memory "as much as needed". Check for `NULL`, keep the result of `realloc` in a temporary, free exactly
once and never touch freed memory.
