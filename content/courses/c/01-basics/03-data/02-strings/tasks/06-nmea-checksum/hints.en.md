## Direction

Three steps: XOR the bytes from position 1 to `*`, parse two hex digits, compare.

## Key idea

A helper `hex_value(c)`: `'0'..'9'` → `c - '0'`, `'A'..'F'` → `c - 'A' + 10`, the same for lower case,
otherwise −1. After the two digits there must be `'\0'`.

## Near solution

`if (s[0] != '$') return 0; while (s[i] && s[i] != '*') sum ^= (unsigned char)s[i++]; if (s[i] != '*') return 0;` — then `hi = hex_value(s[i+1])`, `lo = hex_value(s[i+2])`, `s[i+3] == '\0'`, `sum == hi * 16 + lo`.
