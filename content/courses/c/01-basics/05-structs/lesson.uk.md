---
title: "Структури і об'єднання"
summary: "struct, typedef, масиви структур, union і те саме значення як байти"
---

## Задача

Точка маршруту — це номер, широта і довгота разом. Пакет телеметрії — тип, час і значення. Структура збирає різнотипні
поля в одне ціле, яке можна передати у функцію чи зберегти в масиві. Об'єднання дає подивитися на ті самі байти як на
різні типи — так розбирають і збирають пакети.

## Найменший приклад

```c run
#include <stdio.h>
#include <stdint.h>

typedef struct {
    int id;
    double lat, lon;
} Waypoint;

typedef union {
    uint16_t word;
    uint8_t bytes[2];
} Word;

int main(void) {
    Waypoint route[2] = { { 1, 50.45, 30.52 }, { .id = 2, .lat = 49.84, .lon = 24.03 } };
    for (int i = 0; i < 2; i++)
        printf("%d: %.2f %.2f\n", route[i].id, route[i].lat, route[i].lon);

    Word w = { .word = 0x1234 };
    printf("%02x %02x\n", w.bytes[0], w.bytes[1]);
    return 0;
}
```

```output
1: 50.45 30.52
2: 49.84 24.03
34 12
```

## Як це працює

- `struct` — поля, розміщені в пам'яті по черзі; доступ — `p.x`, через вказівник — `ptr->x` (те саме, що `(*ptr).x`).
- `typedef` дає типу коротке ім'я: `Waypoint` замість `struct waypoint`.
- Ініціалізація за порядком `{ 1, 50.45, 30.52 }` або за іменами `{ .id = 2, … }`.
- Великі структури передають у функцію вказівником (`const Waypoint *p`), щоб не копіювати.
- `union` — усі поля починаються з однієї адреси; розмір — як у найбільшого поля. Записали `word`, прочитали
  `bytes`: побачили, як число лежить у пам'яті.
- Молодший байт `0x34` — перший: це **little-endian**, порядок байтів і WebAssembly, і STM32.

## Що ламається і чому

Компілятор вирівнює поля, вставляючи порожні байти. Структуру не можна просто відправити «як є» байтами: на іншій
платформі розміщення може бути іншим.

```c run
#include <stdio.h>

struct packet { char type; int value; };

int main(void) {
    printf("%zu\n", sizeof(struct packet));   /* 1 + 4, but 8: three padding bytes */
    return 0;
}
```

```output
8
```

## Структура як результат функції

Структуру можна присвоювати, передавати й повертати цілком: копіюються всі поля. Тому кілька результатів зручно
повернути однією структурою замість кількох вихідних вказівників. Так радить і Google C++ Style Guide («віддавай
перевагу поверненому значенню над вихідними параметрами»).

```c run
#include <stdio.h>

typedef struct {
    int min, max;
    long long sum;
} Stats;

Stats stats_of(const int a[], int n) {        /* returns a whole struct: no output pointers */
    Stats s = { a[0], a[0], 0 };
    for (int i = 0; i < n; i++) {
        if (a[i] < s.min) s.min = a[i];
        if (a[i] > s.max) s.max = a[i];
        s.sum += a[i];
    }
    return s;
}

int main(void) {
    int alt[5] = { 120, 135, 90, 160, 150 };
    Stats s = stats_of(alt, 5);
    Stats copy = s;                           /* assignment copies every field */
    copy.max = 0;
    printf("min %d max %d avg %lld\n", s.min, s.max, s.sum / 5);
    printf("copy.max %d, s.max %d\n", copy.max, s.max);
    return 0;
}
```

```output
min 90 max 160 avg 131
copy.max 0, s.max 160
```

Для маленьких структур (кілька полів) повернення за значенням дешеве. Великі (сотні байтів) на мікроконтролері
передають вказівником `const T *`: кожна копія займає стек.

## Порядок полів важить

Кожне поле вирівнюється на свій розмір, тож порядок полів змінює розмір структури. Правило: від більших полів до
менших.

```c run
#include <stdio.h>

struct loose { char a; int b; char c; };   /* char, 3 padding, int, char, 3 padding */
struct tight { int b; char a; char c; };   /* int, char, char, 2 padding */

int main(void) {
    printf("%zu %zu\n", sizeof(struct loose), sizeof(struct tight));
    return 0;
}
```

```output
12 8
```

У масиві з 1000 записів журналу різниця — 4 КБ, а на STM32F072 це четверта частина всієї RAM. Детально про
вирівнювання — на рівні 4.

## Тегований union: одне повідомлення — різні формати

Протокол шле повідомлення різних типів. Зберігати їх можна в одному типі: поле-«тег» каже, яке поле `union`
зараз дійсне. `enum` дає тегам імена (`MSG_GPS` = 0, `MSG_BATTERY` = 1, …) замість голих чисел.

```c run
#include <stdio.h>

typedef enum { MSG_GPS, MSG_BATTERY } MsgType;

typedef struct {
    MsgType type;                 /* the tag says which union member is valid */
    union {
        struct { int lat_e6, lon_e6; } gps;
        int millivolts;
    } as;
} Msg;

void print_msg(const Msg *m) {
    switch (m->type) {
    case MSG_GPS:
        printf("GPS %d.%06d %d.%06d\n", m->as.gps.lat_e6 / 1000000, m->as.gps.lat_e6 % 1000000,
               m->as.gps.lon_e6 / 1000000, m->as.gps.lon_e6 % 1000000);
        break;
    case MSG_BATTERY:
        printf("battery %d mV\n", m->as.millivolts);
        break;
    }
}

int main(void) {
    Msg log[2] = { { .type = MSG_GPS, .as.gps = { 50450100, 30523400 } },
                   { .type = MSG_BATTERY, .as.millivolts = 11870 } };
    for (int i = 0; i < 2; i++) print_msg(&log[i]);
    printf("%zu bytes per message\n", sizeof(Msg));
    return 0;
}
```

```output
GPS 50.450100 30.523400
battery 11870 mV
12 bytes per message
```

Читати не той член union, що записано, — помилка логіки (а для деяких типів і невизначена поведінка). Тому кожне
читання йде через `switch` за тегом. Координати зберігаються в мільйонних частках градуса як `int`, а не `double`:
точність до ~10 см і жодної плаваючої коми.

## Типові помилки

- Порівняння структур через `==` — не компілюється; порівнюй поля.
- Читання з `union` поля, яке не записували, на платформі з іншим порядком байтів — інший результат.
- Передача великої структури за значенням у часто викликану функцію — зайве копіювання.

## Підсумок

`struct` групує поля, `typedef` скорочує ім'я, `->` — доступ через вказівник. `union` показує ті самі байти як різні
типи, а порядок байтів у пам'яті — little-endian.
