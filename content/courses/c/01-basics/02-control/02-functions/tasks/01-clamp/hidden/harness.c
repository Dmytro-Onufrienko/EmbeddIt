#include <stdio.h>
#include <embeddit.h>

int clamp(int x, int lo, int hi);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int x, lo, hi;
        if (scanf("%d %d %d", &x, &lo, &hi) != 3) return 1;
        printf("%d\n", clamp(x, lo, hi));
    }
    embeddit_measure_end();

    return 0;
}
