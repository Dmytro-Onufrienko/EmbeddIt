#include <stdio.h>

int save_log(const char *path, const int *a, int n) {
    FILE *f = fopen(path, "w");
    if (!f) return -1;
    for (int i = 0; i < n; i++) fprintf(f, "%d\n", a[i]);
    fclose(f);
    return 0;
}
