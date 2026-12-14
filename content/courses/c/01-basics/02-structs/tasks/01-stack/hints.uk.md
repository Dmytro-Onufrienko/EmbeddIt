## З чого почати

`size` — кількість значень у стеку, верхнє значення — `items[size - 1]`.

## Ключова ідея

Push пише в `items[size]` і збільшує `size`; pop зменшує `size` і читає `items[size]`. Спершу перевір межі.

## Майже рішення

Push: `if (s->size == STACK_CAPACITY) return false; s->items[s->size++] = value;`. Pop: `if (s->size == 0) return false; *value = s->items[--s->size];`.
