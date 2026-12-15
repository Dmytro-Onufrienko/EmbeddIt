void min_max(const int *a, int n, int *lo, int *hi) {
    *lo = *hi = 0;
    for (int i = 0; i < n; i++) {
        if (a[i] < *lo) *lo = a[i];
        if (a[i] > *hi) *hi = a[i];
    }
}
