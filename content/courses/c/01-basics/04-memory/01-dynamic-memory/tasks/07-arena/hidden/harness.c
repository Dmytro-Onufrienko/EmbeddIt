#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <embeddit.h>
#include "arena.h"

int main(void) {
    unsigned long cap;
    int q;
    if (scanf("%lu %d", &cap, &q) != 2) return 1;
    Arena a = { malloc(cap), cap, 0 };
    if (!a.base) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        char op;
        if (scanf(" %c", &op) != 1) return 1;
        if (op == 'r') {
            arena_reset(&a);
            puts("reset");
            continue;
        }
        unsigned long long req;
        if (scanf("%llu", &req) != 1) return 1;
        size_t n = req > SIZE_MAX ? SIZE_MAX : (size_t)req;
        unsigned char *p = arena_alloc(&a, n);
        if (p == NULL) puts("null");
        else printf("%lu\n", (unsigned long)(p - a.base));
    }
    embeddit_measure_end();
    free(a.base);
    return 0;
}
