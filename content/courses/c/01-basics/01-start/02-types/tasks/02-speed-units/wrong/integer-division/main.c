#include <stdio.h>

int main(void) {
    double kmh;
    if (scanf("%lf", &kmh) != 1) return 1;
    printf("%.2f\n", kmh * (1000 / 3600));
    return 0;
}
