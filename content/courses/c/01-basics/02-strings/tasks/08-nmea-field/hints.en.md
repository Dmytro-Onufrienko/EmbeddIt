## Direction

Walk the string counting commas: while the counter equals k, you are inside the field you need.

## Key idea

A separate index `j` for `out`: copy a character only if `j < cap - 1`. After the pass, `out[j] = '\0'`.
`strtok` will not do: it skips empty fields.

## Near solution

`int field = 0, j = 0; for (i = 0; s[i]; i++) { if (s[i] == ',') { if (field++ == k) break; } else if (field == k && j < cap - 1) out[j++] = s[i]; } out[j] = '\0';`
