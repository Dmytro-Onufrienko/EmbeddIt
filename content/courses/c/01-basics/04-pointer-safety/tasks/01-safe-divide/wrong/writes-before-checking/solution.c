#include <limits.h>
#include <stddef.h>

int safe_div(int a, int b, int *q, int *r) {
    if (b == 0 || (a == INT_MIN && b == -1)) return -1;
    if (q == NULL) return -1;
    *q = a / b;
    if (r == NULL) return -1;
    *r = a % b;
    return 0;
}
