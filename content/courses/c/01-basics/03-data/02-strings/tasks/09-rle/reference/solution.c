#include <stdio.h>

void rle(const char s[], char out[]) {
    int i = 0, j = 0;
    while (s[i] != '\0') {
        char c = s[i];
        int count = 0;
        while (s[i] == c) {
            i++;
            count++;
        }
        out[j++] = c;
        j += sprintf(out + j, "%d", count);
    }
    out[j] = '\0';
}
