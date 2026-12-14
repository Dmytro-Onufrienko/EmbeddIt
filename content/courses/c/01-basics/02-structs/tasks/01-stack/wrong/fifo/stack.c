#include "stack.h"

void stack_init(Stack *s) {
    s->size = 0;
}

bool stack_push(Stack *s, int value) {
    if (s->size == STACK_CAPACITY) return false;
    s->items[s->size++] = value;
    return true;
}

/* Takes the bottom value: a queue, not a stack. */
bool stack_pop(Stack *s, int *value) {
    if (s->size == 0) return false;
    *value = s->items[0];
    for (int i = 1; i < s->size; i++) s->items[i - 1] = s->items[i];
    s->size--;
    return true;
}
