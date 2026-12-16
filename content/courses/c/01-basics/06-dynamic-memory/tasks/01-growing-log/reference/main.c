#include <stdio.h>
#include <stdlib.h>

int main(void) {
    size_t cap = 16, count = 0;
    int *data = malloc(cap * sizeof *data);
    if (!data) return 1;
    int x;
    while (scanf("%d", &x) == 1) {
        if (count == cap) {
            int *bigger = realloc(data, 2 * cap * sizeof *data);
            if (!bigger) {
                free(data);
                return 1;
            }
            data = bigger;
            cap *= 2;
        }
        data[count++] = x;
    }
    for (size_t i = count; i > 0; i--) printf(i == count ? "%d" : " %d", data[i - 1]);
    printf("\n");
    free(data);
    return 0;
}
