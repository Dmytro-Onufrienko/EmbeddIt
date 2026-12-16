An arena is the fastest allocator: allocation is one addition, release is one assignment, no block headers
and no fragmentation. It fits wherever objects live "in a batch": a frame, a packet, a request, a control step.
`& ~7` rounds to a multiple of 8 because 8 is a power of two. The check `n > cap - off` is the same trick as in the
bounds-checked copy task: subtract from the known-large value instead of adding to the unknown one. Without it a
`SIZE_MAX` request "fits", and the program writes past the arena.
