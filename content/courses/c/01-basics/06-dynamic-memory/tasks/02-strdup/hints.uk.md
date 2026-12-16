## Напрям

Копія — це нова пам'ять. Повернути `s` означає повернути той самий рядок.

## Ключова ідея

Розмір — `strlen(s) + 1`: місце для `'\0'`.

## Майже рішення

`size_t n = strlen(s) + 1; char *copy = malloc(n); if (copy) memcpy(copy, s, n); return copy;`
