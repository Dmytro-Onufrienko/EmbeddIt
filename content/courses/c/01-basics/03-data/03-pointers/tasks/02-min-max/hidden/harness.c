#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

void min_max(const int *a, int n, int *lo, int *hi);

int main(void) {
    int n;
    if (scanf("%d", &n) != 1) return 1;
    int *a = malloc(n * sizeof *a);
    if (!a) return 1;
    for (int i = 0; i < n; i++)
        if (scanf("%d", &a[i]) != 1) return 1;
    embeddit_measure_begin();
    int lo, hi;
    min_max(a, n, &lo, &hi);
    embeddit_measure_end();
    printf("%d %d\n", lo, hi);
    free(a);
    return 0;
}
