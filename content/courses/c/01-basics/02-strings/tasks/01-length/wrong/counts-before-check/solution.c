#include <stddef.h>

size_t my_strlen(const char *s) {
    size_t n = 0;
    do n++; while (s[n] != '\0');
    return n;
}
