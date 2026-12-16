#define DEBUG
#include <stdio.h>

#include "log.h"

void debug_log(int flag, const char *msg) {
    if (flag)
        LOG(msg);
    else
        puts("skip");
}
