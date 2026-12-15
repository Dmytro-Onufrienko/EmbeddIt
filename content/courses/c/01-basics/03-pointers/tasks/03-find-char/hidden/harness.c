#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

const char *find_char(const char *s, char c);

int main(void) {
    int cap;
    char c;
    if (scanf("%d %c", &cap, &c) != 2) return 1;
    getchar();
    char *s = malloc(cap + 2);
    if (!s) return 1;
    if (!fgets(s, cap + 2, stdin)) s[0] = '\0';
    s[strcspn(s, "\n")] = '\0';
    embeddit_measure_begin();
    const char *p = find_char(s, c);
    embeddit_measure_end();
    printf("%d\n", p ? (int)(p - s) : -1);
    free(s);
    return 0;
}
