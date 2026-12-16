## Напрям

`fopen(path, "w")`, цикл з `fprintf(f, "%d\n", a[i])`, `fclose`.

## Ключова ідея

Без `fclose` дані можуть лишитися в буфері, і програма, що читає файл, побачить його порожнім.

## Майже рішення

`FILE *f = fopen(path, "w"); if (!f) return -1; for (…) fprintf(f, "%d\n", a[i]); fclose(f); return 0;`
