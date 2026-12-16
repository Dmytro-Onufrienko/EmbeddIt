#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <embeddit.h>

int count_ones(uint32_t x);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    uint32_t *x = malloc(q * sizeof *x);
    int *ones = malloc(q * sizeof *ones);
    if (!x || !ones) return 1;
    for (int i = 0; i < q; i++) {
        unsigned v;
        if (scanf("%u", &v) != 1) return 1;
        x[i] = v;
    }
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) ones[i] = count_ones(x[i]);
    embeddit_measure_end();
    for (int i = 0; i < q; i++) printf("%d\n", ones[i]);
    free(x);
    free(ones);
    return 0;
}
