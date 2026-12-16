#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int n, k;
    if (scanf("%d %d", &n, &k) != 2) return 1;
    int *count = calloc(k, sizeof *count);
    if (!count) return 1;
    for (int i = 0; i < n; i++) {
        int ch;
        if (scanf("%d", &ch) != 1) break;
        count[ch]++;
    }
    for (int c = 1; c <= k; c++) printf(c > 1 ? " %d" : "%d", count[c]);
    printf("\n");
    free(count);
    return 0;
}
