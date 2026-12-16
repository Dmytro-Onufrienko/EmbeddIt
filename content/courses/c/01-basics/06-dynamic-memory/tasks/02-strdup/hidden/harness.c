#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <embeddit.h>

char *my_strdup(const char *s);

int main(void) {
    int cap;
    if (scanf("%d", &cap) != 1) return 1;
    getchar();
    char *s = malloc(cap + 2);
    if (!s) return 1;
    if (!fgets(s, cap + 2, stdin)) s[0] = '\0';
    s[strcspn(s, "\n")] = '\0';
    embeddit_measure_begin();
    char *copy = my_strdup(s);
    embeddit_measure_end();
    if (!copy || copy == s) {
        puts("not a copy");
        return 0;
    }
    memset(s, 'X', strlen(s));
    printf("%s|\n", copy);
    free(copy);
    free(s);
    return 0;
}
