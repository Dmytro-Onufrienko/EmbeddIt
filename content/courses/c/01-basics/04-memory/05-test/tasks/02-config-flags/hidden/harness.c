#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <embeddit.h>

int load_flags(const char *path, uint32_t *flags);

int main(void) {
    unsigned start;
    char flag[8];
    if (scanf("%x %7s", &start, flag) != 2) return 1;
    getchar();
    if (flag[0] == '1') {
        FILE *f = fopen("config.cfg", "w");
        if (!f) return 1;
        char buf[4096];
        size_t k;
        while ((k = fread(buf, 1, sizeof buf, stdin)) > 0) fwrite(buf, 1, k, f);
        fclose(f);
    }
    uint32_t flags = start;
    embeddit_measure_begin();
    int rc = load_flags("config.cfg", &flags);
    embeddit_measure_end();
    printf("%d %08x\n", rc, (unsigned)flags);
    return 0;
}
