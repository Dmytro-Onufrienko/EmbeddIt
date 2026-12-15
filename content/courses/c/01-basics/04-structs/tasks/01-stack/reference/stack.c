#include "stack.h"

void stack_init(Stack *s) {
    s->size = 0;
}

bool stack_push(Stack *s, int value) {
    if (s->size == STACK_CAPACITY) return false;
    s->items[s->size++] = value;
    return true;
}

bool stack_pop(Stack *s, int *value) {
    if (s->size == 0) return false;
    *value = s->items[--s->size];
    return true;
}
