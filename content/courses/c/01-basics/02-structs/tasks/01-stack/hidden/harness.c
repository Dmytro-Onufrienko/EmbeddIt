#include <stdio.h>
#include <embeddit.h>
#include "stack.h"

/* q operations, one per line: "push X" prints ok or full, "pop" prints the value or empty. */
int main(void) {
    static Stack s;
    int q;
    if (scanf("%d", &q) != 1) return 1;
    embeddit_measure_begin();
    stack_init(&s);
    for (int i = 0; i < q; i++) {
        char op[8];
        if (scanf("%7s", op) != 1) return 1;
        if (op[1] == 'u') {
            int x;
            if (scanf("%d", &x) != 1) return 1;
            puts(stack_push(&s, x) ? "ok" : "full");
        } else {
            int x;
            if (stack_pop(&s, &x)) printf("%d\n", x);
            else puts("empty");
        }
    }
    embeddit_measure_end();
    return 0;
}
