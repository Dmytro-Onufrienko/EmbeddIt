#include <stdio.h>

void rle(const char s[], char out[]) {
    int j = 0, count = 1;
    for (int i = 1; s[i] != '\0'; i++) {
        if (s[i] == s[i - 1]) {
            count++;
        } else {
            out[j++] = s[i - 1];
            j += sprintf(out + j, "%d", count);
            count = 1;
        }
    }
    out[j] = '\0';
}
