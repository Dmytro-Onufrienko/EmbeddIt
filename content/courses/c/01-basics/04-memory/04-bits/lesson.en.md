---
title: "Bitwise operations"
summary: "& | ^ ~ << >>, masks, setting, clearing and testing a bit, unsigned shifts"
---

## The problem

A drone status word is 8 or 32 flags in one number: "armed", "GPS fix", "low battery". Microcontroller registers work
the same way: each bit switches something on. Bitwise operations change and test single bits without touching the
others.

## Minimal example

```c run
#include <stdio.h>
#include <stdint.h>

#define FLAG_ARMED (1u << 0)
#define FLAG_GPS   (1u << 3)

int main(void) {
    uint8_t status = 0;
    status |= FLAG_ARMED | FLAG_GPS;                 /* set */
    printf("0x%02x\n", status);
    status &= (uint8_t)~FLAG_ARMED;                  /* clear */
    printf("0x%02x armed=%d gps=%d\n", status, (status & FLAG_ARMED) != 0, (status & FLAG_GPS) != 0);
    status ^= FLAG_GPS;                              /* toggle */
    printf("0x%02x %u\n", status, 0xF0u >> 4);
    return 0;
}
```

```output
0x09
0x08 armed=0 gps=1
0x00 15
```

## How it works

- `1u << n` is a mask with a one in bit n.
- `x |= mask` sets bits; `x &= ~mask` clears them; `x ^= mask` toggles; `(x & mask) != 0` tests.
- `x >> n` shifts right; for unsigned types the left bits fill with zeros. A field of several bits:
  `(x >> 4) & 0xF`.
- Use unsigned types for bitwise work (`uint8_t`, `uint32_t`, the `u` suffix).

## What breaks and why

Shifting a signed number into the sign bit, and shifting by the type's width or more, are undefined behaviour:

```c fragment
int a = 1 << 31;          /* undefined: overflows int */
uint32_t b = 1u << 32;    /* undefined: shift by the full width */
```

Write `1u << 31` and keep the shift smaller than the type's width.

## Common mistakes

- `x & mask == 0` — `==` binds tighter than `&`; write `(x & mask) == 0`.
- `&&` instead of `&` (logical "and" instead of bitwise).
- `~mask` for a `uint8_t` gives an `int` with ones in the high bits — cast explicitly when assigning to a narrow type.

## Summary

`|=` sets, `&= ~` clears, `^=` toggles, `&` tests. Unsigned types, `1u << n`, parentheses around `x & mask`.
