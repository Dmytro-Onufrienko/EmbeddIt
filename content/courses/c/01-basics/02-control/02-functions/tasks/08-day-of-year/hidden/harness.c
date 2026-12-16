#include <stdio.h>
#include <embeddit.h>

int day_of_year(int year, int month, int day);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int y, m, d;
        if (scanf("%d %d %d", &y, &m, &d) != 3) return 1;
        printf("%d\n", day_of_year(y, m, d));
    }
    embeddit_measure_end();
    return 0;
}
