#include <stdint.h>

uint16_t make_word(uint8_t hi, uint8_t lo) {
    return (uint16_t)((hi << 8) | lo);
}
