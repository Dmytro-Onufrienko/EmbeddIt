#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

void swap(int *a, int *b);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int a, b;
        if (scanf("%d %d", &a, &b) != 2) return 1;
        swap(&a, &b);
        printf("%d %d\n", a, b);
    }
    embeddit_measure_end();

    return 0;
}
