#include <stdio.h>
#include <string.h>

int main(void) {
    char line[128];
    while (fgets(line, sizeof line, stdin)) {
        char name[32] = "";
        int value = 0;
        if (strncmp(line, "SET", 3) == 0) {
            sscanf(line, "SET %31s %d", name, &value);
            printf("set %s = %d\n", name, value);
        } else if (strncmp(line, "GET", 3) == 0) {
            sscanf(line, "GET %31s", name);
            printf("get %s\n", name);
        } else {
            puts("error");
        }
    }
    return 0;
}
