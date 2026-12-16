#include <stdint.h>

int count_ones(uint32_t x) {
    int v = (int)x, c = 0;
    while (v) {
        c += v & 1;
        v >>= 1;
    }
    return c;
}
