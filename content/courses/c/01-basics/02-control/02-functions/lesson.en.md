---
title: "Functions"
summary: "Declarations and definitions, pass by value, return, prototypes, scope"
---

## The problem

The same check (is a value within limits, is a number prime) is needed in many places. Copied code has to be fixed in
every copy, and one copy gets forgotten. A function gives the check a name, keeps it in one place and lets you test it
apart from the rest of the program.

## Minimal example

```c run
#include <stdio.h>

int clamp(int x, int lo, int hi);            /* prototype: declared before use */

int main(void) {
    printf("%d %d %d\n", clamp(-5, 0, 100), clamp(42, 0, 100), clamp(250, 0, 100));
    return 0;
}

int clamp(int x, int lo, int hi) {           /* definition */
    if (x < lo) return lo;
    if (x > hi) return hi;
    return x;
}
```

```output
0 42 100
```

## Anatomy of a function

```c fragment
int        clamp   (int x, int lo, int hi)   { ... }
/* type of   name     parameters: type + name  body */
/* result             of each input            */
```

- **Result type**: what the function returns (`int`, `double`, …). `void` means "returns nothing".
- **Parameters**: the inputs. A function without parameters is written `f(void)` (the difference from `f()` is
  below).
- **Body**: the statements in braces. `return expression;` hands back the result and ends the function right away,
  so the rest of the body does not run. `clamp` has three `return`s, and the first one execution reaches wins.

## Declaration and definition

The compiler reads a file top to bottom. When it sees a call `clamp(...)`, it must already know the parameters and
the result type, so it can check the arguments and use the result correctly.

- A **definition** is the function with its body. There is exactly one.
- A **declaration (prototype)** is only the "signature" with a semicolon: `int clamp(int x, int lo, int hi);`. There
  can be as many as you like.

So there are two ways: define the function above `main`, or put a prototype at the top and the definition anywhere
below. Large programs put prototypes into `.h` header files (topic "Preprocessor").

## What happens on a call

```c run
#include <stdio.h>

int square(int n) {
    int result = n * n;
    printf("  square(%d): result = %d\n", n, result);
    return result;
}

int main(void) {
    int a = 3;
    printf("before: a = %d\n", a);
    int b = square(a);
    int c = square(a + 1);
    printf("after: a = %d, b = %d, c = %d\n", a, b, c);
    return 0;
}
```

```output
before: a = 3
  square(3): result = 9
  square(4): result = 16
after: a = 3, b = 9, c = 16
```

Step by step for `square(a + 1)`:

1. The argument is evaluated: `a + 1` gives `4`.
2. A new parameter `n` is created, and the value `4` is **copied** into it.
3. The body runs, and the local variable `result` appears.
4. `return result;` sends `16` back to the call site, and then `n` and `result` disappear.
5. `16` is stored in `c`. `a` stays `3` the whole time.

Every call gets its **own** copies of parameters and local variables. They live in an area of memory called the
stack and are released as soon as the function returns.

## Scope

A name is visible only in the part of the program where it is declared:

```c run
#include <stdio.h>

int limit = 100;                 /* global: visible in every function below */

void show(void) {
    printf("show: limit = %d\n", limit);
}

int main(void) {
    int limit = 5;               /* local: hides the global inside main */
    printf("main: limit = %d\n", limit);
    show();
    {
        int limit = 1;           /* a block has its own scope too */
        printf("block: limit = %d\n", limit);
    }
    printf("main again: limit = %d\n", limit);
    return 0;
}
```

```output
main: limit = 5
show: limit = 100
block: limit = 1
main again: limit = 5
```

`show` does not see `main`'s local `limit`, because functions do not see each other's variables. An inner declaration
with the same name **hides** the outer one until the end of its block. The code compiles, but it is hard to read, so
avoid reusing names (`-Wshadow` warns about it).

## What breaks and why

**1. A function "changes" its parameter, but only changes its own copy:**

```c run
#include <stdio.h>

void reset(int value) { value = 0; }

int main(void) {
    int counter = 5;
    reset(counter);
    printf("%d\n", counter);
    return 0;
}
```

```output
5
```

`reset` zeroes its own copy, and `counter` in `main` stays unchanged. The compiler notices: `-Wextra` warns
`parameter 'value' set but not used`. For a function to change the caller's variable
you need pointers (topic "Pointers"). Until then, return the result: `counter = reset_value();`.

**2. An argument is silently converted to the parameter's type:**

```c run
#include <stdio.h>

int half(int x) { return x / 2; }

int main(void) {
    printf("%d\n", half(7));      /* integer division: 3 */
    printf("%d\n", half(7.9));    /* 7.9 is converted to int 7 before the call */
    return 0;
}
```

```output
3
3
```

The parameter is an `int`, so `7.9` is cut to `7` before the call, and `7 / 2` in integers is `3`. clang warns about
it (`implicit conversion from 'double' to 'int' changes value`), gcc only with `-Wconversion`. This is where the
prototype helps: it is what tells the compiler which type to convert the argument to.

**3. `f()` and `f(void)` are different things (before C23):**

```c fragment
int count();       /* C17 and earlier: parameters are unspecified, count(1, 2, 3) compiles */
int count(void);   /* no parameters: count(1) is a compile error */
```

Before C23, empty parentheses in a declaration meant "parameters unknown", and the compiler did not check calls. In
C23 `()` finally means "no parameters", but C99/C11/C17 code is still everywhere, so write `(void)`.

## Common mistakes

- **A missing `return` on one path.** If execution reaches the end of a non-`void` function and the result is used,
  the behavior is undefined: the program gets garbage. `-Wall` warns: `control reaches end of non-void function`.
- **Calling before declaring.** Since C99 this is an error or at least the warning `implicit declaration of
  function`. Do not ignore it: the compiler then guesses the result type (`int`) and does not check the arguments.
- **Ignoring the result.** `clamp(x, 0, 100);` without an assignment changes nothing, because the result is thrown
  away.
- **Relying on the order of argument evaluation.** In `f(next(), next())` the standard does not say which `next()`
  runs first. If the order matters, put the calls on separate lines, as in the `square` example.
- **Global variables instead of parameters.** A function that reads and writes globals cannot be tested on its own:
  its result depends on the whole program.

## How functions are written in reliable code

The NASA/JPL "Power of Ten" rules for safety-critical code (G. Holzmann, 2006) have two rules about functions:

- **Keep them short.** A function should fit on one printed page, about 60 lines at most. A long function usually
  does several jobs and should be split.
- **Check the input and the result.** A function checks that its parameters are valid (as `clamp` limits `x`), and
  the caller checks the result of every non-`void` function.

Two habits in the same spirit: one function does one job, and its name says what it does (`read_sensor`,
`is_prime`). A function that depends only on its parameters and changes nothing around it (like `clamp`, or `square`
without the `printf`) is the easiest to test: the same arguments always give the same result.

## Summary

- A function = result type + name + parameters + body. `return` hands back a value and ends the function.
- Declare a function (with a prototype or the definition) before its first call. Without parameters, write `(void)`.
- Parameters are copies, so a function cannot change the caller's variable through one.
- Local variables live only during the call, and an inner name hides an outer one.
- Short functions that check their input, with results checked after the call, are the basis of reliable code.
