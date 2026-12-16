#include <stdio.h>
#include <embeddit.h>

unsigned long long isqrt(unsigned long long x);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        unsigned long long x;
        if (scanf("%llu", &x) != 1) return 1;
        printf("%llu\n", isqrt(x));
    }
    embeddit_measure_end();
    return 0;
}
