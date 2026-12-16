#ifndef STACK_H
#define STACK_H

#include <stdbool.h>

#define STACK_CAPACITY 1024

typedef struct {
    int items[STACK_CAPACITY];
    int size;
} Stack;

/* Makes the stack empty. */
void stack_init(Stack *s);

/* Pushes value on top. Returns false, and changes nothing, when the stack is full. */
bool stack_push(Stack *s, int value);

/* Pops the top value into *value. Returns false when the stack is empty. */
bool stack_pop(Stack *s, int *value);

#endif
