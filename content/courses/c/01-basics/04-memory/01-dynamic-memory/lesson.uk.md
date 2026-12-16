---
title: "Динамічна пам'ять"
summary: "malloc, calloc, realloc, free; перевірка NULL; витоки, подвійне звільнення, use-after-free"
---

## Задача

Скільки показників прийде за політ — невідомо наперед. Масив фіксованого розміру або замалий, або марнує пам'ять.
Динамічна пам'ять (купа) виділяється під час роботи програми скільки треба і звільняється, коли вже не потрібна.

## Найменший приклад

```c run
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int cap = 2, count = 0;
    int *data = malloc(cap * sizeof *data);
    if (!data) return 1;
    for (int v = 10; v <= 50; v += 10) {
        if (count == cap) {
            int *bigger = realloc(data, 2 * cap * sizeof *data);
            if (!bigger) { free(data); return 1; }
            data = bigger;
            cap *= 2;
            printf("grown to %d\n", cap);
        }
        data[count++] = v;
    }
    for (int i = 0; i < count; i++) printf(i ? " %d" : "%d", data[i]);
    printf("\n");
    free(data);
    return 0;
}
```

```output
grown to 4
grown to 8
10 20 30 40 50
```

## Як це працює

- `malloc(байти)` повертає вказівник на нову ділянку або `NULL`, якщо пам'яті немає. Вміст — сміття.
- `calloc(кількість, розмір)` — те саме, але заповнює нулями.
- `realloc(p, нові_байти)` змінює розмір, зберігаючи вміст; може перенести дані на нову адресу. Результат — у
  тимчасову змінну: якщо `realloc` поверне `NULL`, стара ділянка лишається дійсною, і її треба звільнити.
- Подвоєння місткості дає в середньому O(1) на додавання; збільшення на 1 — O(n) на кожне.
- `free(p)` повертає пам'ять. Кожен `malloc` — рівно один `free`.
- `sizeof *data` замість `sizeof(int)` — розмір правильний, навіть якщо тип вказівника зміниться.

## Що ламається і чому

Після `free` вказівник досі містить стару адресу, але пам'ять уже чужа:

```c fragment
free(data);
data[0] = 1;      /* use-after-free: undefined behaviour */
free(data);       /* double free: corrupts the allocator */
```

AddressSanitizer ловить обидві помилки (`heap-use-after-free`, `double-free`), а також витоки — пам'ять, яку
не звільнили. Корисна звичка: `free(data); data = NULL;`.

## Де живуть дані

| Область | Що там | Хто звільняє | На STM32F072 |
|---|---|---|---|
| Стек | локальні змінні, параметри, адреси повернення | автоматично, на виході з функції | частина 16 КБ RAM, зазвичай 1–2 КБ |
| Статична (`.data`/`.bss`) | глобальні й `static` змінні | ніхто: живуть усю програму | решта RAM |
| Купа | усе з `malloc` | ти, викликом `free` | що лишилося, якщо купу взагалі ввімкнено |
| Flash | код, рядкові літерали, `static const` таблиці | — | 128 КБ, лише читання |

Стек і купа ростуть назустріч одне одному. На ПК переповнення стека дає аварійну зупинку з повідомленням, а на
мікроконтролері без захисту пам'яті стек мовчки затирає купу чи статичні змінні.

## Хто звільняє: володіння

Кожна виділена ділянка має **власника**: код, який зобов'язаний її звільнити. Найнадійніша схема — пара функцій
«створити / знищити» навколо структури і чіткий коментар, хто власник:

```c run
#include <stdio.h>
#include <stdlib.h>

typedef struct {
    int *data;
    int len, cap;
} IntBuf;

/* Returns 0 on success. The caller owns the buffer and must call buf_free. */
int buf_init(IntBuf *b, int cap) {
    b->data = malloc((size_t)cap * sizeof *b->data);
    b->len = 0;
    b->cap = b->data ? cap : 0;
    return b->data ? 0 : -1;
}

int buf_push(IntBuf *b, int v) {
    if (b->len == b->cap) return -1;          /* fixed capacity: no hidden realloc */
    b->data[b->len++] = v;
    return 0;
}

void buf_free(IntBuf *b) {
    free(b->data);
    b->data = NULL;                           /* a second buf_free is now harmless */
    b->len = b->cap = 0;
}

int main(void) {
    IntBuf b;
    if (buf_init(&b, 3) != 0) return 1;
    for (int v = 10; v <= 40; v += 10)
        printf("push %d: %s\n", v, buf_push(&b, v) == 0 ? "ok" : "full");
    buf_free(&b);
    buf_free(&b);
    printf("len after free: %d\n", b.len);
    return 0;
}
```

```output
push 10: ok
push 20: ok
push 30: ok
push 40: full
len after free: 0
```

Після `free` вказівник обнулено, тож повторне знищення безпечне. У C++ цю пару автоматизують деструктори й
`std::unique_ptr` — «один власник», як радить Google Style Guide.

## Прибирання при помилці

Якщо функція виділяє кілька ресурсів і одне виділення не вдається, треба звільнити вже виділене. `free(NULL)`
нічого не робить, тож усі вказівники можна звільнити разом, без окремих перевірок:

```c run
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Copies src into two new buffers; on any failure frees what was allocated. */
int make_copies(const char *src, char **a, char **b) {
    size_t n = strlen(src) + 1;
    char *x = malloc(n);
    char *y = malloc(n);
    if (x == NULL || y == NULL) {
        free(x);                  /* free(NULL) does nothing, so no extra checks */
        free(y);
        return -1;
    }
    memcpy(x, src, n);
    memcpy(y, src, n);
    *a = x;
    *b = y;
    return 0;
}

int main(void) {
    char *a, *b;
    if (make_copies("telemetry", &a, &b) != 0) return 1;
    b[0] = 'T';
    printf("%s %s\n", a, b);
    free(a);
    free(b);
    return 0;
}
```

```output
telemetry Telemetry
```

`char **a` — вихідний параметр типу «вказівник»: функція повертає через нього адресу нової ділянки. У ядрі Linux
таке прибирання пишуть через `goto cleanup`, але правила NASA забороняють `goto`, тому в критичному коді обирають
структуру, як тут.

## Переповнення розміру

Розмір часто приходить ззовні, і множення `n * sizeof` може переповнитися: `malloc` виділить кілька байтів, а
програма запише мегабайти.

```c fragment
size_t n = count_from_packet;
int *p = malloc(n * sizeof *p);            /* n * 4 can wrap around: a tiny buffer, then a huge write */
int *q = calloc(n, sizeof *q);             /* calloc checks the multiplication itself */
if (n > SIZE_MAX / sizeof *p) return -1;   /* or check it before malloc */
```

Це SEI CERT MEM35-C: «виділяй достатньо пам'яті для об'єкта». `calloc` сам перевіряє множення і повертає `NULL`.

## Правило NASA №3: без купи після ініціалізації

Power of Ten забороняє динамічне виділення пам'яті після ініціалізації. Причини:

- **Фрагментація.** Після тисяч `malloc`/`free` вільна пам'ять розбивається на дрібні шматки, і запит на 1 КБ не
  вдається, хоча вільно 4 КБ. Від запуску це не залежить: збій з'являється через години польоту.
- **Непередбачуваний час.** `malloc` шукає вільний блок, і тривалість цього пошуку не обмежена. У контурі керування
  з періодом 1 мс так не можна.
- **Немає плану на `NULL`.** Що має робити автопілот, якщо пам'ять скінчилася посеред маневру?

Тому вбудований код виділяє все під час старту (статичні масиви або `malloc` лише в `init`) і далі використовує
**пули блоків фіксованого розміру** та **арени** — обидва є в задачах цієї теми. Їхні операції виконуються за O(1)
і не фрагментують пам'ять.

## Типові помилки

- `p = realloc(p, …)` — якщо поверне `NULL`, стара адреса втрачена, і це витік.
- Немає перевірки на `NULL` після `malloc`.

## Підсумок

Купа — пам'ять «скільки треба». Перевіряй `NULL`, зберігай результат `realloc` у тимчасову змінну, звільняй рівно
один раз і не торкайся звільненого.
