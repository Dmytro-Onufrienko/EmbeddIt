## Direction

Compare characters from both ends, moving towards the middle.

## Key idea

`tolower` from `<ctype.h>` brings both characters to one case. Pass `(unsigned char)c` so as not to pass a negative value.

## Near solution

`size_t i = 0, j = strlen(s); while (i + 1 < j) { if (tolower((unsigned char)s[i]) != tolower((unsigned char)s[j - 1])) return 0; i++; j--; } return 1;`
