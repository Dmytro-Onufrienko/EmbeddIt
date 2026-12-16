#include <stdio.h>
#include <string.h>
#include <embeddit.h>

const char *parse_uint(const char *s, unsigned *out);

static char line[256];

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    if (!fgets(line, sizeof line, stdin)) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        if (!fgets(line, sizeof line, stdin)) line[0] = '\0';
        line[strcspn(line, "\n")] = '\0';
        int count = 0;
        unsigned long long sum = 0;
        const char *p = line;
        while (*p != '\0') {
            unsigned v;
            const char *next = parse_uint(p, &v);
            if (next != NULL) {
                count++;
                sum += v;
                p = next;
            } else {
                p++;
            }
        }
        printf("%d %llu\n", count, sum);
    }
    embeddit_measure_end();
    return 0;
}
