#include <stdio.h>

int main(void) {
    int n, x, lo = 0, hi = 0;
    if (scanf("%d", &n) != 1) return 1;
    for (int i = 0; i < n; i++) {
        if (scanf("%d", &x) != 1) return 1;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
    }
    printf("%d %d\n", lo, hi);
    return 0;
}
