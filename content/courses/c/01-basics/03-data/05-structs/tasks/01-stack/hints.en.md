## Where to start

`size` is the number of values in the stack, and the top value is `items[size - 1]`.

## Key idea

Push writes at `items[size]` and grows `size`; pop shrinks `size` and reads `items[size]`. Check the limits first.

## Almost there

Push: `if (s->size == STACK_CAPACITY) return false; s->items[s->size++] = value;`. Pop: `if (s->size == 0) return false; *value = s->items[--s->size];`.
