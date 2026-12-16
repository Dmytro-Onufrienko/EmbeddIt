## Direction

The function received addresses — change the values behind them through `*a` and `*b`.

## Key idea

After `*a = *b` the old value of `*a` is lost. Save it first.

## Near solution

`int t = *a; *a = *b; *b = t;`
