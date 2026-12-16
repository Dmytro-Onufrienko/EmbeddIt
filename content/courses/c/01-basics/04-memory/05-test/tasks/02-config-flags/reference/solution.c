#include <stdio.h>
#include <stdint.h>

int load_flags(const char *path, uint32_t *flags) {
    FILE *f = fopen(path, "r");
    if (!f) return -1;
    int bit, state, lines = 0;
    while (fscanf(f, "%d %d", &bit, &state) == 2) {
        if (state) *flags |= 1u << bit;
        else *flags &= ~(1u << bit);
        lines++;
    }
    fclose(f);
    return lines;
}
