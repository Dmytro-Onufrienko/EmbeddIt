#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

void rle(const char s[], char out[]);

static char line[100010];

int main(void) {
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\n")] = '\0';
    char *out = malloc(2 * strlen(line) + 1);
    if (!out) return 1;
    embeddit_measure_begin();
    rle(line, out);
    embeddit_measure_end();
    puts(out);
    free(out);
    return 0;
}
