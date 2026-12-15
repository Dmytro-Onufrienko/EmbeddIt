---
title: "Pointer safety"
summary: "NASA/JPL, MISRA, CERT and Google rules: parameter checks, const, aliasing, dangling pointers, bounds"
---

## The problem

Most serious bugs in C programs come from pointers: dereferencing `NULL`, writing past the end of an array, using
memory that no longer exists. On an aircraft, a rocket or a drone such a bug gives no error message: it silently
corrupts neighbouring data. That is why industries where failure costs lives have written rules for pointers. This
topic is about those rules and the reasons behind them.

## Minimal example

A function that writes its result through a pointer checks everything it receives and reports an error with its
return code. The caller checks that code:

```c run
#include <stdio.h>

#define CHANNELS 4

static const int raw[CHANNELS] = { 512, 498, 1023, 0 };

/* Returns 0 and stores the reading in *out, or -1 if the request is invalid. */
int read_sensor(int channel, int *out) {
    if (out == NULL) return -1;                         /* check every pointer parameter */
    if (channel < 0 || channel >= CHANNELS) return -1;  /* check every index */
    *out = raw[channel];
    return 0;
}

int main(void) {
    int value = -1;
    if (read_sensor(2, &value) == 0) printf("channel 2: %d\n", value);
    if (read_sensor(7, &value) != 0) printf("channel 7: rejected, value still %d\n", value);
    if (read_sensor(1, NULL) != 0) printf("NULL output: rejected\n");
    return 0;
}
```

```output
channel 2: 1023
channel 7: rejected, value still 1023
NULL output: rejected
```

When a request is rejected, `value` does not change: the function writes nothing until it is sure it can.

## Rules from real standards

**NASA/JPL "Power of Ten"** (G. Holzmann, 2006; the JPL coding standard used for Mars rover software builds on
them):

- *Rule 9.* Restrict pointers: no more than one level of dereferencing in an expression (`**pp` is not allowed), no
  dereferences hidden in macros or `typedef`s, no function pointers. The goal is that both a person and a static
  analyzer can follow where every pointer points.
- *Rule 7.* Every function checks its parameters, and the caller checks the result.

**MISRA C:2012** (the automotive standard, widely used in avionics and defense):

- *Rule 18.1.* Pointer arithmetic must stay within the same array.
- *Rule 18.4* (advisory). Prefer indexing `a[i]` to `p + i` and `p++`: an index is easier to check against bounds.
- *Rule 18.6.* The address of a local variable must not be stored where it outlives the variable.

**SEI CERT C** (secure coding rules from Carnegie Mellon):

- *EXP34-C.* Do not dereference null pointers.
- *ARR30-C.* Do not form or use out-of-bounds pointers or array subscripts.
- *DCL30-C.* Do not return or store addresses of objects whose lifetime has ended.

**The Google C++ Style Guide** says the same with other tools: return results with `return`
rather than output parameters; use references, which cannot be null, for required output parameters; every
dynamically allocated object has one owner (`std::unique_ptr`); write `nullptr` instead of `NULL`.

## How it works: the habits that follow

- **Initialize every pointer** — with a valid address or `NULL`. An uninitialized pointer holds a random address,
  and a `NULL` check will not save it.
- **Check every pointer parameter** if `NULL` is possible, and **every index** before use.
- **Return a status, not just a value:** `0` is success, negative is an error, the result goes through a pointer.
  Then an error can never be mistaken for a valid value.
- **`const` wherever data is only read.** The compiler catches an accidental write, and the reader sees at once that
  the function changes nothing:

```c fragment
const int *p;              /* the data is read-only through p; p itself can move */
int *const q = &x;         /* q always points to x; the data can change */
const int *const r = &x;   /* neither can change */
```

- **The length travels with the pointer** (`p, n` or `begin, end`). A pointer does not know how many elements follow
  it.

## What breaks and why

**1. Aliasing.** Two pointers may point to the same variable, and a function written for different objects gives a
surprising result:

```c run
#include <stdio.h>

void add_twice(int *dst, const int *src) {
    *dst += *src;
    *dst += *src;
}

int main(void) {
    int x = 1, y = 1;
    add_twice(&x, &y);     /* expected: 1 + 1 + 1 */
    add_twice(&y, &y);     /* dst and src are the same variable */
    printf("x = %d, y = %d\n", x, y);
    return 0;
}
```

```output
x = 3, y = 4
```

The second call gave 4, not 3: after the first `+=`, `*src` changed too, because it is the same variable. Such bugs
appear in `memcpy` on overlapping regions (that is what `memmove` is for) and in any "from one buffer to another"
function. The `restrict` keyword (C99) is a promise to the compiler that there is no aliasing. It may rely on that
promise when optimizing, and a broken promise is undefined behavior.

**2. A dangling pointer.** The pointer outlived the object it pointed to:

```c fragment
int *p;
{
    int reading = 42;
    p = &reading;
}                          /* reading no longer exists here */
printf("%d\n", *p);        /* undefined behavior: p dangles */
```

The program may even print 42, because the memory has not been overwritten yet. That is exactly why such bugs live
for years. AddressSanitizer catches them as `stack-use-after-scope`.

**3. A pointer out of bounds.** Undefined behavior starts when such a pointer is *computed*, not only when it is
dereferenced:

```c fragment
int a[5];
int *end = a + 5;          /* fine: one past the end, as a boundary */
int *bad = a + 6;          /* undefined behavior, even without *bad */
int *before = a - 1;       /* undefined behavior too */
```

The optimizer may assume that `p + i` stays within the array and drop checks that do not.

## Common mistakes

- Checking for `NULL` *after* dereferencing: `int v = *p; if (p == NULL) …` — the compiler may remove the check as
  "impossible".
- A bounds check `if (p + n > end)` when `p + n` is already past the array. Comparing lengths is safe:
  `if (n > end - p)`.
- Several levels of dereferencing in one expression (`*(*(p + i) + j)`) where `a[i][j]` is simpler and safer.
- Returning a pointer to a local array or a string built on the stack.
- Casting `const` away (`(int *)const_ptr`) and writing through it — undefined behavior if the object really is
  `const` (for example, a table in flash).

## Summary

- Every pointer initialized, every pointer parameter and every index checked, every function result checked.
- `const` on everything that is only read. The length travels with the pointer.
- Aliasing, dangling pointers and out-of-bounds access are the three main bug classes. Sanitizers catch them in
  tests; the MISRA/CERT/NASA rules keep them from appearing.
