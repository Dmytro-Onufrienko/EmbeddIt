#include <stdio.h>

int main(void) {
    double kmh;
    if (scanf("%lf", &kmh) != 1) return 1;
    printf("%.2f\n", kmh * 1000.0 / 3600.0);
    return 0;
}
