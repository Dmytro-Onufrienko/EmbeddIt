#ifndef POOL_H
#define POOL_H

#define POOL_BLOCKS 32
#define BLOCK_SIZE 16

void pool_init(void);
void *pool_alloc(void);   /* a free block of BLOCK_SIZE bytes, or NULL if none is left */
int pool_free(void *p);   /* 0 — freed; -1 — p is not the start of a block of this pool, or that block is already free */

#endif
