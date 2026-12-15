---
title: "Strings"
summary: "char[] and '\\0', strlen, strcmp, strncpy and snprintf, reading a line with fgets"
---

## The problem

Callsigns, ground station commands, log lines — these are text. In C a string is an array of `char` ending with a
zero byte `'\0'`. Every function in `<string.h>` relies on this convention.

## Minimal example

```c run
#include <stdio.h>
#include <string.h>

int main(void) {
    char callsign[16] = "Sokil";
    printf("%s has %zu letters, takes %zu bytes\n", callsign, strlen(callsign), sizeof callsign);

    char status[32];
    snprintf(status, sizeof status, "%s-%d ready", callsign, 7);
    printf("%s\n", status);

    printf("%d\n", strcmp(callsign, "Sokil") == 0);
    return 0;
}
```

```output
Sokil has 5 letters, takes 16 bytes
Sokil-7 ready
1
```

## How it works

- `"Sokil"` takes 6 bytes: 5 letters and `'\0'`. `strlen` counts the letters up to the zero, `sizeof` gives the size
  of the array.
- `strcmp(a, b)` returns 0 when the strings are equal. `a == b` compares addresses, not contents.
- `snprintf(buf, sizeof buf, …)` never writes more than the buffer size and always adds `'\0'` — the safe way to build
  a string.
- `strncpy` does not add `'\0'` when the source is too long — the zero must be written by hand after it.
- `fgets(buf, sizeof buf, stdin)` reads a line together with `'\n'`; to drop it: `buf[strcspn(buf, "\n")] = '\0';`.

## What breaks and why

`strcpy` does not know the buffer size: a long string overwrites the memory after the array — a classic
vulnerability:

```c fragment
char name[8];
strcpy(name, "Very long callsign");   /* writes 19 bytes into 8 */
```

The same goes for `scanf("%s", name)` without a width: write `scanf("%7s", name)`.

## Characters are numbers

A `char` is a small integer, and `'A'` is just another way to write code 65 (the ASCII table). The digits
`'0'`…`'9'` are consecutive, so a digit's value is `c - '0'`. The `<ctype.h>` functions (`isdigit`, `isalpha`,
`isspace`, `toupper`) test and convert characters. Pass them an `unsigned char`: a byte above 127 in a signed `char`
is negative, and then the behavior is undefined.

```c run
#include <ctype.h>
#include <stdio.h>

int main(void) {
    char text[] = "Alt 120m";
    int digits = 0, value = 0;
    for (int i = 0; text[i] != '\0'; i++) {
        unsigned char c = (unsigned char)text[i];
        if (isdigit(c)) {
            digits++;
            value = value * 10 + (c - '0');   /* '7' - '0' == 7 */
        }
    }
    printf("'A' = %d, '0' = %d\n", 'A', '0');
    printf("%d digits, value %d\n", digits, value);
    printf("%c\n", toupper((unsigned char)'m'));
    return 0;
}
```

```output
'A' = 65, '0' = 48
3 digits, value 120
M
```

The loop runs to `'\0'`, not to `sizeof`: that way the string is processed to its real end.

## Splitting fields

Protocols like NMEA (GPS) send fields separated by commas: `$GPGGA,123519,4807.038,N,…`. The most reliable way is to
walk the string character by character and count separators:

```c run
#include <stdio.h>

int main(void) {
    char line[] = "GGA,4807.038,N,,1";
    printf("[");
    for (int i = 0; line[i] != '\0'; i++) {
        if (line[i] == ',') printf("]\n[");
        else putchar(line[i]);
    }
    printf("]\n");
    return 0;
}
```

```output
[GGA]
[4807.038]
[N]
[]
[1]
```

An empty field (`,,`) is still a field: in GPS it means "no data". The standard `strtok` merges consecutive
separators and **skips** such fields; it also modifies the string and keeps state between calls. It is not suitable
for protocols.

## Numbers from text: strtol instead of atoi

`atoi("12a")` silently gives 12 and `atoi("abc")` gives 0, so an error cannot be told from a real zero. `strtol`
reports where reading stopped, and `errno == ERANGE` says the number does not fit:

```c run
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>

void check(const char text[]) {
    char *end;                            /* strtol stores where it stopped reading */
    errno = 0;
    long v = strtol(text, &end, 10);
    if (end == text) printf("%s: no number\n", text);
    else if (errno == ERANGE) printf("%s: out of range\n", text);
    else if (*end != '\0') printf("%s: junk after %ld\n", text, v);
    else printf("%s: ok %ld\n", text, v);
}

int main(void) {
    check("120");
    check("12a");
    check("abc");
    check("99999999999999999999");
    printf("atoi: %d %d\n", atoi("12a"), atoi("abc"));
    return 0;
}
```

```output
120: ok 120
12a: junk after 12
abc: no number
99999999999999999999: out of range
atoi: 12 0
```

`end` is a pointer to the first unread character (pointers are the next topic). Three checks cover everything: was
anything read, is there no overflow, is there no "tail". Always parse values from configs and external commands this
way.

## Common mistakes

- Forgetting room for `'\0'`: a 5-letter string needs an array of at least 6.
- Comparing strings with `==`.
- `fgets` keeps the `'\n'` at the end — and `strcmp` with the expected string is "unexpectedly" not zero.

## Summary

A string is a `char` array with a zero at the end. Always pass the buffer size explicitly: `snprintf`, `fgets`, `%7s`.
