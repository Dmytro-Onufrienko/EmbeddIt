## Direction

Parse the sign, then loop over digits, then check that you reached `'\0'` and read at least one digit.

## Key idea

Accumulate the magnitude in a `long`: `v = v * 10 + (c - '0')`. As soon as `v` exceeds 32768 you can stop
growing it (remember "too big"), otherwise a long string overflows even a `long`.

## Near solution

At the end: a negative value is allowed up to 32768, a positive one up to 32767: `if (neg ? v > 32768 : v > 32767) return fallback; return neg ? -v : v;`
