#include <stdio.h>
#include <embeddit.h>

#include "max.h"

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int a, b;
        if (scanf("%d %d", &a, &b) != 2) return 1;
        printf("%d %d %d %d\n", MAX(a, b) * 2, 10 - MAX(a, b), MAX(a & 1, b & 1), -MAX(a, b));
    }
    embeddit_measure_end();
    return 0;
}
