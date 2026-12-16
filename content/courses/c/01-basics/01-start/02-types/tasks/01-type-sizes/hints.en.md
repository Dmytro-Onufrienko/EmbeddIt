## Direction

The `sizeof` operator gives the size.

## Key idea

`sizeof` has type `size_t`; print it with `%zu`. Types like `int8_t` come from `<stdint.h>`.

## Near solution

`printf("int %zu\n", sizeof(int));` — and so on for each type.
