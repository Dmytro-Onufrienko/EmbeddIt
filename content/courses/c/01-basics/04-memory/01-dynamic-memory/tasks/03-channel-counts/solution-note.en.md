`calloc(k, sizeof *count)` allocates and zeroes the counters in one call. The shift `ch - 1` turns numbers from 1 into indices from 0; without it the last channel writes past the block.
