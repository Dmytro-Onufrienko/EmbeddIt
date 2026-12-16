#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

size_t my_strlen(const char *s);

int main(void) {
    int cap;
    if (scanf("%d", &cap) != 1) return 1;
    getchar();
    char *s = malloc(cap + 2);
    if (!s) return 1;
    if (!fgets(s, cap + 2, stdin)) s[0] = '\0';
    s[strcspn(s, "\n")] = '\0';
    embeddit_measure_begin();
    size_t len = my_strlen(s);
    embeddit_measure_end();
    printf("%zu\n", len);
    free(s);
    return 0;
}
