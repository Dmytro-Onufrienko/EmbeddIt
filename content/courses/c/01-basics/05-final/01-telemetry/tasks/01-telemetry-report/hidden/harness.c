#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

#include "telemetry.h"

int main(void) {
    int cap = 1024, n = 0;
    char **lines = malloc(cap * sizeof *lines);
    if (!lines) return 1;
    char buf[128];
    while (fgets(buf, sizeof buf, stdin)) {
        buf[strcspn(buf, "\n")] = '\0';
        if (n == cap) {
            cap *= 2;
            char **bigger = realloc(lines, cap * sizeof *lines);
            if (!bigger) return 1;
            lines = bigger;
        }
        lines[n] = malloc(strlen(buf) + 1);
        if (!lines[n]) return 1;
        strcpy(lines[n++], buf);
    }
    SensorStats *out = malloc((n > 0 ? n : 1) * sizeof *out);
    if (!out) return 1;
    int rejected = 0;
    embeddit_measure_begin();
    int sensors = analyze(lines, n, out, &rejected);
    embeddit_measure_end();
    if (sensors < 0) puts("out of memory");
    else printf("bad %d\n", rejected);
    for (int i = 0; i < sensors; i++) printf("%d %d %d %d %.2f\n", out[i].id, out[i].count, out[i].min, out[i].max, out[i].avg);
    for (int i = 0; i < n; i++) free(lines[i]);
    free(lines);
    free(out);
    return 0;
}
