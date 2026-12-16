#include <stdio.h>
#include <string.h>

struct report {
    char callsign[16];
    int battery;
};

int main(void) {
    char target[16];
    int n;
    if (scanf("%15s %d", target, &n) != 2) return 1;
    int found = 0, battery = 0;
    for (int i = 0; i < n; i++) {
        struct report r;
        if (scanf("%15s %d", r.callsign, &r.battery) != 2) return 1;
        if (!found && strcmp(r.callsign, target) == 0) {
            found = 1;
            battery = r.battery;
        }
    }
    if (found) printf("%d\n", battery);
    else printf("NOT FOUND\n");
    return 0;
}
