---
title: "Building and compiling"
summary: "How program text becomes an executable and why warnings matter"
---

## The problem

An onboard computer does not run C text. It has to be turned into machine code first — and the compiler should help
find mistakes before the program ever runs.

## Minimal example

```c run
#include <stdio.h>

int main(void) {
    printf("STATUS: READY\n");
    return 0;
}
```

```output
STATUS: READY
```

## How it works

From text to program takes three steps:

1. The **preprocessor** pastes in the contents of `#include <stdio.h>` — the declarations of `printf` and the other
   I/O functions.
2. The **compiler** turns C into machine instructions for a particular processor (here WebAssembly in the browser; on a
   microcontroller, an ARM Cortex-M0).
3. The **linker** joins your code with the library (the implementation of `printf`) into one executable.

`main` is the entry point. The value it returns is the exit status: `0` means "all good".

On your own computer you compile like this (on this site it happens when you press "Run"):

```sh
gcc -std=c17 -Wall -Wextra -o status main.c
./status
```

`-Wall -Wextra` turn on warnings. In embedded work they are treated as errors: a warning today is a failure in flight
tomorrow.

## What breaks and why

Without `#include <stdio.h>` the compiler does not know what `printf` is. Modern C (since C99) treats that as an error:

```c fragment
int main(void) {
    printf("STATUS: READY\n");  /* error: call to undeclared library function 'printf' */
    return 0;
}
```

## Common mistakes

- A missing `\n` at the end of a line: the output can run into the next one.
- `void main()` instead of `int main(void)`: not standard C, and the exit status is lost.
- Ignoring warnings "because the program works anyway".

## Summary

Preprocessor → compiler → linker. Always compile with `-Wall -Wextra` and leave no warnings.
