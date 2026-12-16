#include <ctype.h>
#include <string.h>

int is_palindrome(const char *s) {
    size_t i = 0, j = strlen(s);
    while (i + 1 < j) {
        if (tolower((unsigned char)s[i]) != tolower((unsigned char)s[j - 1])) return 0;
        i++;
        j--;
    }
    return 1;
}
