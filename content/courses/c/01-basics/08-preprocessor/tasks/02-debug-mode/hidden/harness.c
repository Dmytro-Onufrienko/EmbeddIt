#include <stdio.h>
#include <embeddit.h>

#include "log.h"

/* debug_on.c: the same header with DEBUG defined. */
void debug_log(int flag, const char *msg);

int main(void) {
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    for (int i = 0; i < q; i++) {
        int flag;
        char msg[64];
        if (scanf("%d %63s", &flag, msg) != 2) return 1;
        debug_log(flag, msg);
        LOG(msg); /* release build: prints nothing */
    }
    embeddit_measure_end();
    return 0;
}
