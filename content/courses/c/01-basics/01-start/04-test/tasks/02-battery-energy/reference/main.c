#include <stdio.h>

int main(void) {
    int c, u, q;
    if (scanf("%d %d %d", &c, &u, &q) != 3) return 1;
    long long e = (long long)c * u * q;
    printf("ENERGY %.2f Wh\n", e / 1000000.0);
    return 0;
}
