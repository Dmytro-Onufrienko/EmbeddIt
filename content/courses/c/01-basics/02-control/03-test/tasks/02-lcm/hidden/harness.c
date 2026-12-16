#include <stdio.h>
#include <embeddit.h>

long long lcm(int a, int b);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int a, b;
        if (scanf("%d %d", &a, &b) != 2) return 1;
        printf("%lld\n", lcm(a, b));
    }
    embeddit_measure_end();
    return 0;
}
