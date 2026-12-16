#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <embeddit.h>

uint16_t make_word(uint8_t hi, uint8_t lo);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        unsigned hi, lo;
        if (scanf("%x %x", &hi, &lo) != 2) return 1;
        printf("%04x\n", (unsigned)make_word((uint8_t)hi, (uint8_t)lo));
    }
    embeddit_measure_end();

    return 0;
}
