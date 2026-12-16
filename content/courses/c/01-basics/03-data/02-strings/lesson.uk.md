---
title: "Рядки"
summary: "char[] і '\\0', strlen, strcmp, strncpy і snprintf, читання рядка з fgets"
---

## Задача

Позивні, команди наземної станції, рядки журналу — це текст. У C рядок — це масив `char`, що закінчується нульовим
байтом `'\0'`. Усі функції `<string.h>` працюють саме з цією домовленістю.

## Найменший приклад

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

## Як це працює

- `"Sokil"` займає 6 байтів: 5 літер і `'\0'`. `strlen` рахує літери до нуля, `sizeof` — розмір масиву.
- `strcmp(a, b)` повертає 0, якщо рядки рівні. `a == b` порівнює адреси, а не вміст.
- `snprintf(buf, sizeof buf, …)` ніколи не пише більше за розмір буфера і завжди ставить `'\0'` — безпечний спосіб
  зібрати рядок.
- `strncpy` не ставить `'\0'`, якщо джерело задовге, — після нього нуль треба дописати вручну.
- `fgets(buf, sizeof buf, stdin)` читає рядок разом із `'\n'`; прибрати його: `buf[strcspn(buf, "\n")] = '\0';`.

## Що ламається і чому

`strcpy` не знає розміру буфера: довгий рядок перезапише пам'ять за масивом — класична вразливість:

```c fragment
char name[8];
strcpy(name, "Very long callsign");   /* writes 19 bytes into 8 */
```

Те саме з `scanf("%s", name)` без ширини: пиши `scanf("%7s", name)`.

## Символи — це числа

`char` — маленьке ціле число, а `'A'` — лише інший запис коду 65 (таблиця ASCII). Цифри `'0'`…`'9'` ідуть підряд,
тому значення цифри — `c - '0'`. Функції `<ctype.h>` (`isdigit`, `isalpha`, `isspace`, `toupper`) перевіряють і
перетворюють символи. Аргумент їм передавай як `unsigned char`: байт понад 127 у знаковому `char` від'ємний, і
тоді поведінка невизначена.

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

Цикл іде до `'\0'`, а не до `sizeof`: так рядок обробляється до свого справжнього кінця.

## Розбір полів

Протоколи на кшталт NMEA (GPS) передають поля через кому: `$GPGGA,123519,4807.038,N,…`. Найнадійніше йти рядком
посимвольно й рахувати роздільники:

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

Порожнє поле (`,,`) — це теж поле: у GPS воно означає «даних немає». Стандартна `strtok` склеює кілька роздільників
поспіль і такі поля **пропускає**, а ще змінює рядок і пам'ятає стан між викликами. Для протоколів вона не годиться.

## Числа з тексту: strtol замість atoi

`atoi("12a")` мовчки дає 12, а `atoi("abc")` — 0, тож помилку не відрізниш від справжнього нуля. `strtol` повідомляє,
де зупинилося читання, а `errno == ERANGE` — що число не вміщається:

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

`end` — вказівник на перший непрочитаний символ (вказівники — наступна тема). Три перевірки покривають усе: чи
прочитано хоч щось, чи немає переповнення, чи немає «хвоста». Значення з конфігурацій і команд, що приходять ззовні,
завжди розбирай саме так.

## Типові помилки

- Забути місце для `'\0'`: для рядка з 5 літер потрібен масив щонайменше на 6.
- Порівняння рядків через `==`.
- `fgets` залишає `'\n'` у кінці — і `strcmp` з очікуваним рядком «несподівано» не дорівнює нулю.

## Підсумок

Рядок — `char`-масив із нулем у кінці. Розмір буфера завжди передавай явно: `snprintf`, `fgets`, `%7s`.
