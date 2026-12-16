## Direction

A static array of blocks, a stack of free block numbers and an array of `in_use` flags.

## Key idea

Allocation: pop a number off the stack, mark it in use, return the block's address. Release: check that the
address is inside the array (compare as `uintptr_t` — comparing pointers to different objects is
undefined), that the offset is a multiple of the block size and that the block is in use; then push the
number back.

## Near solution

`off = (uintptr_t)p - (uintptr_t)storage; if (p == NULL || (uintptr_t)p < (uintptr_t)storage || off >= sizeof storage || off % BLOCK_SIZE || !in_use[off / BLOCK_SIZE]) return -1;`
