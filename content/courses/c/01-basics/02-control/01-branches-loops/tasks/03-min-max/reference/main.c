#include <stdio.h>

int main(void) {
    int n, x, lo, hi;
    if (scanf("%d %d", &n, &x) != 2) return 1;
    lo = hi = x;
    for (int i = 1; i < n; i++) {
        if (scanf("%d", &x) != 1) return 1;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
    }
    printf("%d %d\n", lo, hi);
    return 0;
}
