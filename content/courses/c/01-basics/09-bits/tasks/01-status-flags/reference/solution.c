#include <stdint.h>

uint32_t set_flag(uint32_t status, int bit) {
    return status | (1u << bit);
}

uint32_t clear_flag(uint32_t status, int bit) {
    return status & ~(1u << bit);
}

int has_flag(uint32_t status, int bit) {
    return (status >> bit) & 1u;
}
