#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <embeddit.h>

uint32_t set_flag(uint32_t status, int bit);
uint32_t clear_flag(uint32_t status, int bit);
int has_flag(uint32_t status, int bit);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    uint32_t status = 0;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        char op;
        int bit;
        if (scanf(" %c %d", &op, &bit) != 2) return 1;
        if (op == 'S') status = set_flag(status, bit);
        if (op == 'C') status = clear_flag(status, bit);
        if (op == 'T') printf("%d\n", has_flag(status, bit));
        else printf("%08x\n", (unsigned)status);
    }
    embeddit_measure_end();

    return 0;
}
