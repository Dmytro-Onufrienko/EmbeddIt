#include <stdio.h>
#include <stdint.h>

int main(void) {
    int n;
    if (scanf("%d", &n) != 1) return 1;
    int32_t sum = 0;
    for (int i = 0; i < n; i++) {
        int x;
        if (scanf("%d", &x) != 1) return 1;
        sum += x;
        if (sum > INT16_MAX || sum < INT16_MIN) {
            printf("%d\n", i + 1);
            return 0;
        }
    }
    printf("none\n");
    return 0;
}
