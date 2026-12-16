#include <stdio.h>
#include <stdlib.h>
#include <embeddit.h>

int remove_below(int *a, int n, int threshold);

int main(void) {
    int n, threshold;
    if (scanf("%d %d", &n, &threshold) != 2) return 1;
    int *a = malloc((n > 0 ? n : 1) * sizeof *a);
    if (!a) return 1;
    for (int i = 0; i < n; i++)
        if (scanf("%d", &a[i]) != 1) return 1;
    embeddit_measure_begin();
    int m = remove_below(a, n, threshold);
    embeddit_measure_end();
    if (m < 0 || m > n) {
        printf("bad length %d\n", m);
        return 0;
    }
    printf("%d\n", m);
    for (int i = 0; i < m; i++) printf(i ? " %d" : "%d", a[i]);
    printf("\n");
    free(a);
    return 0;
}
