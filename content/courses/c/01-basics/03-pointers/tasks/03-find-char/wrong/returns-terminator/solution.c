#include <stddef.h>

const char *find_char(const char *s, char c) {
    while (*s != '\0' && *s != c) s++;
    return s;
}
