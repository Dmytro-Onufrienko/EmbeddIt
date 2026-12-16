#include "arena.h"

void *arena_alloc(Arena *a, size_t n) {
    size_t off = (a->used + 7) & ~(size_t)7;      /* used <= cap, so this cannot wrap */
    if (n == 0 || off > a->cap || n > a->cap - off) return NULL;
    a->used = off + n;
    return a->base + off;
}

void arena_reset(Arena *a) {
    a->used = 0;
}
