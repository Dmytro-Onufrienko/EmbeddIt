#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

int is_palindrome(const char *s);

int main(void) {
    int cap;
    if (scanf("%d", &cap) != 1) return 1;
    getchar();
    char *s = malloc(cap + 2);
    if (!s) return 1;
    if (!fgets(s, cap + 2, stdin)) s[0] = '\0';
    s[strcspn(s, "\n")] = '\0';
    embeddit_measure_begin();
    int yes = is_palindrome(s);
    embeddit_measure_end();
    printf("%d\n", yes);
    free(s);
    return 0;
}
