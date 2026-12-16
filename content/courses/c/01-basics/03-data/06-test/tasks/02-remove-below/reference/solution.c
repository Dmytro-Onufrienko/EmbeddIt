int remove_below(int *a, int n, int threshold) {
    int w = 0;
    for (int i = 0; i < n; i++)
        if (a[i] >= threshold) a[w++] = a[i];
    return w;
}
