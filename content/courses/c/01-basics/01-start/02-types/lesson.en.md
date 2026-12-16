---
title: "Types and variables"
summary: "Integer and floating types, their sizes and limits; exact-width types from stdint.h"
---

## The problem

A sensor gives a 12-bit value, a packet counter grows into the millions, a speed has a fractional part. Each needs a
type the value is guaranteed to fit in.

## Minimal example

```c run
#include <stdio.h>
#include <stdint.h>

int main(void) {
    uint8_t battery = 87;          /* 0..255 */
    int32_t altitude = -120;       /* exactly 32 bits, signed */
    double speed = 12.5;
    printf("battery=%u altitude=%d speed=%.1f\n", battery, (int)altitude, speed);
    printf("sizes: %zu %zu %zu\n", sizeof battery, sizeof altitude, sizeof speed);
    return 0;
}
```

```output
battery=87 altitude=-120 speed=12.5
sizes: 1 4 8
```

## How it works

- Integer types: `char`, `short`, `int`, `long`, `long long` — signed and `unsigned`. The standard guarantees only
  minimum sizes: `int` at least 16 bits, `long` at least 32. On a PC `long` is often 64 bits, on an ARM
  microcontroller 32.
- That is why code for hardware uses exact-width types from `<stdint.h>`: `uint8_t`, `int16_t`, `uint32_t`, `int64_t`.
  Their size is the same on every platform.
- Floating types: `float` (≈7 significant digits) and `double` (≈15). On a microcontroller without an FPU, `float` is
  computed in software and is slow.
- `sizeof` gives a size in bytes (type `size_t`, printed with `%zu`).

## What breaks and why

An unsigned value wraps around, while signed overflow is undefined behavior (the compiler may do anything):

```c run
#include <stdio.h>
#include <stdint.h>

int main(void) {
    uint8_t counter = 255;
    counter++;                 /* wraps around: 256 does not fit in 8 bits */
    printf("%u\n", counter);
    return 0;
}
```

```output
0
```

## Common mistakes

- Relying on `long` being 64 bits.
- Storing money, coordinates or time in `float` and being surprised by the error.
- A wrong `printf` specifier: `%d` for a `double` prints garbage (the compiler warns with `-Wall`).

## Summary

Choose a type by the range of its values. For hardware and protocols, use the types from `<stdint.h>`. Signed overflow
is a bug, not a wrap-around.
