#include <stdio.h>

long count_lines(const char *path) {
    FILE *f = fopen(path, "r");
    if (!f) return -1;
    long lines = 0;
    int c, last = '\n';
    while ((c = fgetc(f)) != EOF) {
        if (c == '\n') lines++;
        last = c;
    }
    fclose(f);
    if (last != '\n') lines++;
    return lines;
}
