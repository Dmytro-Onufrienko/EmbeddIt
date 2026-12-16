#include <stdio.h>

int main(void) {
    int b, w;
    if (scanf("%d %d", &b, &w) != 2) return 1;
    printf("%d\n", b >= 30 && w <= 12);
    return 0;
}
