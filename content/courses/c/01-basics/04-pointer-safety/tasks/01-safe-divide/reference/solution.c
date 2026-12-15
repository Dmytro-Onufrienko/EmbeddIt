#include <limits.h>
#include <stddef.h>

int safe_div(int a, int b, int *q, int *r) {
    if (q == NULL || r == NULL || b == 0 || (a == INT_MIN && b == -1)) return -1;
    *q = a / b;
    *r = a % b;
    return 0;
}
