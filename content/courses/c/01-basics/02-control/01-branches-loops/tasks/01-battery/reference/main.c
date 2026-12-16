#include <stdio.h>

int main(void) {
    int mv;
    if (scanf("%d", &mv) != 1) return 1;
    if (mv >= 4100) puts("full");
    else if (mv >= 3700) puts("normal");
    else if (mv >= 3400) puts("low");
    else puts("critical");
    return 0;
}
