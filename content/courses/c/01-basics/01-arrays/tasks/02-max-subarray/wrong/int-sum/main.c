#include <stdio.h>

int main(void) {
    int n, a;
    if (scanf("%d %d", &n, &a) != 2) return 1;
    int cur = a, best = a;
    for (int i = 1; i < n; i++) {
        if (scanf("%d", &a) != 1) return 1;
        cur = cur + a > a ? cur + a : a;
        if (cur > best) best = cur;
    }
    printf("%d\n", best);
    return 0;
}
