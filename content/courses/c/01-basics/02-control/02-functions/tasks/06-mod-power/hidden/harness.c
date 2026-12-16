#include <stdio.h>
#include <embeddit.h>

unsigned long long mod_pow(unsigned long long base, unsigned long long exp, unsigned long long mod);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        unsigned long long b, e, m;
        if (scanf("%llu %llu %llu", &b, &e, &m) != 3) return 1;
        printf("%llu\n", mod_pow(b, e, m));
    }
    embeddit_measure_end();
    return 0;
}
