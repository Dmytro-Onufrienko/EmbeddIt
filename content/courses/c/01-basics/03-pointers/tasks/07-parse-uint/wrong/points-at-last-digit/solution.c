#include <stddef.h>

const char *parse_uint(const char *s, unsigned *out) {
    if (*s < '0' || *s > '9') return NULL;
    unsigned v = 0;
    while (*s >= '0' && *s <= '9') v = v * 10 + (unsigned)(*s++ - '0');
    *out = v;
    return s - 1;
}
