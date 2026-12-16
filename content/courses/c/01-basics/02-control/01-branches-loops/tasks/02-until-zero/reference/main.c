#include <stdio.h>

int main(void) {
    long long sum = 0;
    long count = 0;
    int x;
    while (scanf("%d", &x) == 1 && x != 0) {
        count++;
        sum += x;
    }
    printf("%ld %lld\n", count, sum);
    return 0;
}
