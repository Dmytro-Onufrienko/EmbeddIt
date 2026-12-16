#include <stdint.h>

int count_ones(uint32_t x) {
    int c = 0;
    while (x) {
        c += x & 1u;
        x >>= 1;
    }
    return c;
}
