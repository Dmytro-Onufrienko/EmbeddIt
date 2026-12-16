#include <stdio.h>
#include <stdlib.h>
#include <embeddit.h>

int copy_span(int *buf, int len, int dst, int src, int count);

int main(void) {
    int len, q;
    if (scanf("%d %d", &len, &q) != 2) return 1;
    int *buf = malloc(len * sizeof *buf);
    if (!buf) return 1;
    for (int i = 0; i < len; i++) if (scanf("%d", &buf[i]) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int dst, src, count;
        if (scanf("%d %d %d", &dst, &src, &count) != 3) return 1;
        puts(copy_span(buf, len, dst, src, count) == 0 ? "ok" : "error");
    }
    embeddit_measure_end();
    for (int i = 0; i < len; i++) printf("%d%c", buf[i], i == len - 1 ? '\n' : ' ');
    free(buf);
    return 0;
}
