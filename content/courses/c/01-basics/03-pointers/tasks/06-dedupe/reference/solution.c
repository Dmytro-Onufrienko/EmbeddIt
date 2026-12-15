int dedupe(int *a, int n) {
    int *w = a;
    for (const int *p = a + 1; p != a + n; p++) {
        if (*p != *w) *++w = *p;
    }
    return (int)(w - a) + 1;
}
