#include <stdio.h>

int main(void) {
    int n;
    long long a;
    if (scanf("%d %lld", &n, &a) != 2) return 1;
    long long cur = a, best = a;
    for (int i = 1; i < n; i++) {
        if (scanf("%lld", &a) != 1) return 1;
        cur = cur + a > a ? cur + a : a;
        if (cur > best) best = cur;
    }
    printf("%lld\n", best);
    return 0;
}
