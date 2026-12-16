#include <stdio.h>

int main(void) {
    int n;
    if (scanf("%d", &n) != 1) return 1;
    printf("DRONE %d: READY\n", n);
    return 0;
}
