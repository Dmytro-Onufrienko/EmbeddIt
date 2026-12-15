## Direction

Count characters until you meet the zero byte.

## Key idea

Check a character **before** counting it: in an empty string the very first byte is `'\0'`.

## Near solution

`size_t n = 0; while (s[n] != '\0') n++; return n;`
