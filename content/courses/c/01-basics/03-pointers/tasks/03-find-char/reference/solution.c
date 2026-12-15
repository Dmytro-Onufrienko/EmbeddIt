#include <stddef.h>

const char *find_char(const char *s, char c) {
    for (; *s != '\0'; s++)
        if (*s == c) return s;
    return NULL;
}
