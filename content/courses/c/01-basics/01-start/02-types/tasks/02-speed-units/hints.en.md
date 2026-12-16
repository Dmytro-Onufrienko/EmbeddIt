## Direction

Read a `double` with `scanf("%lf", ...)`.

## Key idea

`1000 / 3600` in integers is 0 — you need floating point: `1000.0 / 3600.0`.

## Near solution

`printf("%.2f\n", kmh * 1000.0 / 3600.0);`
