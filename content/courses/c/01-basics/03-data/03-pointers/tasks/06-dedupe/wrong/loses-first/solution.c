int dedupe(int *a, int n) {
    int *w = a;
    for (int i = 1; i < n; i++) {
        if (a[i] != a[i - 1]) *w++ = a[i];
    }
    return (int)(w - a);
}
