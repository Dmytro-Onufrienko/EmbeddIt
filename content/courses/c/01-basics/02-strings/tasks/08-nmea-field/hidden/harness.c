#include <stdio.h>
#include <string.h>
#include <embeddit.h>

void nmea_field(const char s[], int k, char out[], int cap);

static char line[256];
static char out[80];

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int k, cap;
        if (scanf("%d %d", &k, &cap) != 2) return 1;
        fgets(line, sizeof line, stdin);
        if (!fgets(line, sizeof line, stdin)) return 1;
        line[strcspn(line, "\n")] = '\0';
        memset(out, '#', sizeof out - 1);
        out[sizeof out - 1] = '\0';
        nmea_field(line, k, out, cap);
        printf("[%s]\n", out);
    }
    embeddit_measure_end();
    return 0;
}
