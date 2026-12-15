#include <stdio.h>
#include <string.h>

int main(void) {
    char line[128];
    while (fgets(line, sizeof line, stdin)) {
        char cmd[8], name[32], extra;
        int value;
        if (sscanf(line, "%7s %31s %d %c", cmd, name, &value, &extra) == 3 && strcmp(cmd, "SET") == 0)
            printf("set %s = %d\n", name, value);
        else if (sscanf(line, "%7s %31s %c", cmd, name, &extra) == 2 && strcmp(cmd, "GET") == 0)
            printf("get %s\n", name);
        else
            puts("error");
    }
    return 0;
}
