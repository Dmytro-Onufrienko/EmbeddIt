#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

int save_log(const char *path, const int *a, int n);

int main(void) {
    char path[64];
    int n;
    if (scanf("%63s %d", path, &n) != 2) return 1;
    int *a = malloc((n > 0 ? n : 1) * sizeof *a);
    if (!a) return 1;
    for (int i = 0; i < n; i++)
        if (scanf("%d", &a[i]) != 1) return 1;
    embeddit_measure_begin();
    int rc = save_log(path, a, n);
    embeddit_measure_end();
    printf("%d\n", rc);
    if (rc == 0) {
        FILE *f = fopen(path, "r");
        if (!f) {
            puts("no file");
            return 0;
        }
        char line[32];
        long lines = 0;
        long long sum = 0;
        while (fgets(line, sizeof line, f)) {
            lines++;
            sum += atoi(line);
        }
        fclose(f);
        printf("%ld %lld\n", lines, sum);
    }
    free(a);
    return 0;
}
