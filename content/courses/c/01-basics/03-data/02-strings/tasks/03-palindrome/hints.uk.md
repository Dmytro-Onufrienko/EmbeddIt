## Напрям

Порівнюй символи з двох кінців, рухаючись до середини.

## Ключова ідея

`tolower` з `<ctype.h>` зводить обидва символи до одного регістру. Аргумент — `(unsigned char)c`, щоб не передати від'ємне значення.

## Майже рішення

`size_t i = 0, j = strlen(s); while (i + 1 < j) { if (tolower((unsigned char)s[i]) != tolower((unsigned char)s[j - 1])) return 0; i++; j--; } return 1;`
