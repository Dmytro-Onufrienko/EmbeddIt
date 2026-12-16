#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>
#include "pool.h"

static unsigned char *handles[100000];
static unsigned char live[100000];

static unsigned char tag(int k) { return (unsigned char)(k % 251 + 1); }

int main(void) {
    int q, nh = 0, outside = 0;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    pool_init();
    for (int i = 0; i < q; i++) {
        char op;
        int k = 0;
        if (scanf(" %c", &op) != 1) return 1;
        if ((op == 'f' || op == 'x') && scanf("%d", &k) != 1) return 1;
        if (op == 'a') {
            unsigned char *p = pool_alloc();
            if (p == NULL) { puts("full"); continue; }
            memset(p, tag(nh), BLOCK_SIZE);
            handles[nh] = p;
            live[nh++] = 1;
            puts("ok");
            continue;
        }
        int r;
        if (op == 'f') {
            if (live[k]) {
                for (int b = 0; b < BLOCK_SIZE; b++)
                    if (handles[k][b] != tag(k)) { printf("corrupt "); break; }
            }
            r = pool_free(handles[k]);
            if (r == 0) live[k] = 0;
        } else if (op == 'x') {
            r = pool_free(handles[k] + 1);
        } else if (op == 'n') {
            r = pool_free(NULL);
        } else {
            r = pool_free(&outside);
        }
        puts(r == 0 ? "ok" : "error");
    }
    embeddit_measure_end();
    return 0;
}
