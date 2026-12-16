#include <stdio.h>

int file_max(const char *path, int *max) {
    FILE *f = fopen(path, "r");
    if (!f) return -1;
    int count = 0, v;
    while (fscanf(f, "%d", &v) == 1) {
        if (count == 0 || v > *max) *max = v;
        count++;
    }
    fclose(f);
    return count;
}
