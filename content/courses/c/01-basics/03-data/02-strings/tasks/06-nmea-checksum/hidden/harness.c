#include <stdio.h>
#include <string.h>
#include <embeddit.h>

int nmea_valid(const char s[]);

static char line[256];

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    fgets(line, sizeof line, stdin);   /* rest of the first line */
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        if (!fgets(line, sizeof line, stdin)) return 1;
        line[strcspn(line, "\n")] = '\0';
        puts(nmea_valid(line) ? "ok" : "bad");
    }
    embeddit_measure_end();
    return 0;
}
