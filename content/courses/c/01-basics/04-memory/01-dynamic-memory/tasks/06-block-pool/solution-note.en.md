A pool is the main allocator in embedded systems and real-time OSes (in FreeRTOS that is `heap_1`…`heap_5`
and fixed-size queues). All blocks are equal, so there is no fragmentation, and allocation is a pop off a stack in
O(1). The `in_use` array turns a double free from silent memory corruption (the same block twice on the stack, then
two owners of one block) into an error code. The blocks are wrapped in a `union` with `long long` so they are
aligned for any type, like memory from `malloc`.
