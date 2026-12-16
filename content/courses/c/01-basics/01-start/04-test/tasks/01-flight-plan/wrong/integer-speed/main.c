#include <stdio.h>

int main(void) {
    int d, v;
    if (scanf("%d %d", &d, &v) != 2) return 1;
    int t = d / v;
    printf("TIME %d:%02d\n", t / 60, t % 60);
    printf("SPEED %.1f km/h\n", (double)(v * 18 / 5));
    return 0;
}
