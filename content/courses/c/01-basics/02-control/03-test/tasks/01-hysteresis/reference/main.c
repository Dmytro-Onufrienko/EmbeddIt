#include <stdio.h>

int main(void) {
    int lo, hi, n;
    if (scanf("%d %d %d", &lo, &hi, &n) != 3) return 1;
    int on = 0;
    long count = 0;
    for (int i = 0; i < n; i++) {
        int t;
        if (scanf("%d", &t) != 1) return 1;
        if (!on && t > hi) {
            on = 1;
            count++;
        } else if (on && t < lo) {
            on = 0;
        }
    }
    printf("%ld\n", count);
    return 0;
}
