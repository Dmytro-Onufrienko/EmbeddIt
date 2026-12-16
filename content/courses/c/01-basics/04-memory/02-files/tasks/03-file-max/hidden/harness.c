#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

int file_max(const char *path, int *max);

int main(void) {
    char flag[8];
    if (!fgets(flag, sizeof flag, stdin)) return 1;
    if (flag[0] == '1') {
        FILE *f = fopen("readings.txt", "w");
        if (!f) return 1;
        char buf[4096];
        size_t k;
        while ((k = fread(buf, 1, sizeof buf, stdin)) > 0) fwrite(buf, 1, k, f);
        fclose(f);
    }
    int max = 12345;
    embeddit_measure_begin();
    int count = file_max("readings.txt", &max);
    embeddit_measure_end();
    if (count > 0) printf("%d %d\n", count, max);
    else printf("%d\n", count);
    return 0;
}
