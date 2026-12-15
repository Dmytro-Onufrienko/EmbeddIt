## Direction

Walk the string; a run ends when the next character differs (or is `'\0'`).

## Key idea

To write the length, `sprintf(out + j, "%d", count)` is handy — it returns the number of characters
written; or write the number's digits yourself. Do not forget `'\0'` at the end of `out`.

## Near solution

`for (i = 0; s[i]; ) { char c = s[i]; int cnt = 0; while (s[i] == c) { i++; cnt++; } out[j++] = c; j += sprintf(out + j, "%d", cnt); } out[j] = '\0';`
