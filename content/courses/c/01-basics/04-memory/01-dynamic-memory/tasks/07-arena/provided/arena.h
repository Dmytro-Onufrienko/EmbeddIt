#ifndef ARENA_H
#define ARENA_H

#include <stddef.h>

typedef struct {
    unsigned char *base;   /* aligned to 8 */
    size_t cap;            /* bytes available */
    size_t used;           /* bytes taken so far, including alignment gaps */
} Arena;

void *arena_alloc(Arena *a, size_t n);   /* n bytes starting at a multiple of 8, or NULL */
void arena_reset(Arena *a);              /* everything allocated so far is released at once */

#endif
