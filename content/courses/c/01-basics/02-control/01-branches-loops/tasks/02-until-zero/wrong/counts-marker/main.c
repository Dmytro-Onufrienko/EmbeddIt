#include <stdio.h>

int main(void) {
    long long sum = 0;
    long count = 0;
    int x;
    do {
        if (scanf("%d", &x) != 1) break;
        count++;
        sum += x;
    } while (x != 0);
    printf("%ld %lld\n", count, sum);
    return 0;
}
