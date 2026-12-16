#include <string.h>

int is_palindrome(const char *s) {
    size_t i = 0, j = strlen(s);
    while (i + 1 < j) {
        if (s[i] != s[j - 1]) return 0;
        i++;
        j--;
    }
    return 1;
}
