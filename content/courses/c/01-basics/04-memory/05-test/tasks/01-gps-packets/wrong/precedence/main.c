#include <stdio.h>
#include <stdlib.h>

#define FLAG_GPS     (1u << 3)
#define FLAG_LOW_BAT (1u << 5)

int main(void) {
    int cap = 4, count = 0;
    int *good = malloc(cap * sizeof *good);
    if (!good) return 1;
    unsigned flags;
    int value;
    while (scanf("%x %d", &flags, &value) == 2) {
        if (flags & FLAG_GPS && flags & FLAG_LOW_BAT == 0) {
            if (count == cap) {
                int *bigger = realloc(good, 2 * cap * sizeof *good);
                if (!bigger) {
                    free(good);
                    return 1;
                }
                good = bigger;
                cap *= 2;
            }
            good[count++] = value;
        }
    }
    printf("%d\n", count);
    for (int i = count; i > 0; i--) printf(i < count ? " %d" : "%d", good[i - 1]);
    printf("\n");
    free(good);
    return 0;
}
