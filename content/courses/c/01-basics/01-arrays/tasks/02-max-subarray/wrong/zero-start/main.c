#include <stdio.h>

int main(void) {
    int n;
    long long a, cur = 0, best = 0;
    if (scanf("%d", &n) != 1) return 1;
    for (int i = 0; i < n; i++) {
        if (scanf("%lld", &a) != 1) return 1;
        cur = cur + a > 0 ? cur + a : 0;
        if (cur > best) best = cur;
    }
    printf("%lld\n", best);
    return 0;
}
