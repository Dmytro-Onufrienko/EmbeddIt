#include <stddef.h>
#include <stdint.h>
#include "pool.h"

/* The union aligns every block for any basic type, like malloc does. */
static union {
    unsigned char bytes[BLOCK_SIZE];
    long long align;
} storage[POOL_BLOCKS];

static int free_stack[POOL_BLOCKS];
static int top;
static unsigned char in_use[POOL_BLOCKS];

void pool_init(void) {
    for (int i = 0; i < POOL_BLOCKS; i++) {
        free_stack[i] = POOL_BLOCKS - 1 - i;
        in_use[i] = 0;
    }
    top = POOL_BLOCKS;
}

void *pool_alloc(void) {
    if (top == 0) return NULL;
    int i = free_stack[--top];
    in_use[i] = 1;
    return storage[i].bytes;
}

int pool_free(void *p) {
    uintptr_t base = (uintptr_t)storage, addr = (uintptr_t)p;
    if (p == NULL || addr < base || addr >= base + sizeof storage) return -1;
    uintptr_t off = addr - base;
    if (off % sizeof storage[0] != 0) return -1;
    int i = (int)(off / sizeof storage[0]);
    if (!in_use[i]) return -1;   /* double free */
    in_use[i] = 0;
    free_stack[top++] = i;
    return 0;
}
