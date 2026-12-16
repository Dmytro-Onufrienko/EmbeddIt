int remove_below(int *a, int n, int threshold) {
    for (int i = 0; i < n; i++) {
        if (a[i] < threshold) {
            for (int k = i; k + 1 < n; k++) a[k] = a[k + 1];
            n--;
        }
    }
    return n;
}
