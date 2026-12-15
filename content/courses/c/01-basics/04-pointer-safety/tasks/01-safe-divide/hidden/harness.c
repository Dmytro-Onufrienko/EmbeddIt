#include <stdio.h>
#include <embeddit.h>

int safe_div(int a, int b, int *q, int *r);

int main(void) {
    int n;
    if (scanf("%d", &n) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < n; i++) {
        int a, b, mask;
        if (scanf("%d %d %d", &a, &b, &mask) != 3) return 1;
        int qv = 777, rv = 777;
        int status = safe_div(a, b, (mask & 1) ? NULL : &qv, (mask & 2) ? NULL : &rv);
        printf("%s %d %d\n", status == 0 ? "ok" : "error", qv, rv);
    }
    embeddit_measure_end();
    return 0;
}
