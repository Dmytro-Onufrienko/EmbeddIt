#include <stdio.h>
#include <embeddit.h>

#include "count.h"

static const int freq[] = { 5740, 5760, 5780, 5800, 5820, 5840, 5860, 5880 };
static const char *band[] = { "A", "B", "E", "F", "R" };

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    printf("%zu %zu\n", COUNT_OF(freq), COUNT_OF(band));
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        unsigned k;
        if (scanf("%u", &k) != 1) return 1;
        printf("%d %s\n", freq[k % COUNT_OF(freq)], band[k % COUNT_OF(band)]);
    }
    embeddit_measure_end();
    return 0;
}
