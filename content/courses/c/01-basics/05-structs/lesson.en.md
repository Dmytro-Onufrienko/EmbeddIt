---
title: "Structures and unions"
summary: "struct, typedef, arrays of structures, union and the same value as bytes"
---

## The problem

A waypoint is a number, a latitude and a longitude together. A telemetry packet is a type, a time and a value. A
structure gathers fields of different types into one whole that can be passed to a function or kept in an array. A
union lets you look at the same bytes as different types — this is how packets are taken apart and put together.

## Minimal example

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

## How it works

- `struct` — fields placed in memory one after another; access with `p.x`, through a pointer with `ptr->x` (the same
  as `(*ptr).x`).
- `typedef` gives a type a short name: `Waypoint` instead of `struct waypoint`.
- Initialization in order `{ 1, 50.45, 30.52 }` or by name `{ .id = 2, … }`.
- Large structures are passed to functions by pointer (`const Waypoint *p`) to avoid copying.
- `union` — all fields start at the same address; the size is that of the largest field. Write `word`, read `bytes`:
  you see how the number lies in memory.
- The low byte `0x34` comes first: this is **little-endian**, the byte order of both WebAssembly and STM32.

## What breaks and why

The compiler aligns fields by inserting empty bytes. A structure cannot simply be sent "as is" as bytes: another
platform may lay it out differently.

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

## A struct as a function result

A struct can be assigned, passed and returned as a whole: all fields are copied. So several results can be returned
as one struct instead of several output pointers. The Google C++ Style Guide recommends the same ("prefer return
values over output parameters").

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

Returning small structs (a few fields) by value is cheap. Large ones (hundreds of bytes) are passed as `const T *`
on a microcontroller: every copy takes stack space.

## Field order matters

Each field is aligned to its size, so the field order changes the size of the struct. The rule: from larger fields
to smaller ones.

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

In an array of 1000 log records the difference is 4 KB, and on the STM32F072 that is a quarter of all RAM.
Alignment in detail comes at level 4.

## A tagged union: one message, different formats

A protocol sends messages of different types. They can be kept in one type: a "tag" field says which member of the
`union` is currently valid. `enum` gives the tags names (`MSG_GPS` = 0, `MSG_BATTERY` = 1, …) instead of bare
numbers.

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

Reading a different union member than the one written is a logic error (and for some types undefined behavior).
That is why every read goes through a `switch` on the tag. Coordinates are stored in millionths of a degree as
`int`, not `double`: precision of ~10 cm and no floating point.

## Common mistakes

- Comparing structures with `==` does not compile; compare the fields.
- Reading a `union` field that was not written, on a platform with another byte order, gives another result.
- Passing a large structure by value to a frequently called function — needless copying.

## Summary

`struct` groups fields, `typedef` shortens the name, `->` accesses through a pointer. `union` shows the same bytes as
different types, and the byte order in memory is little-endian.
