## Direction

First estimate how large the product c · u · q can get.

## Key idea

2.52 billion does not fit in a 32-bit `int`, and signed overflow is undefined behaviour. Convert the first factor to `long long` or `double`, and the remaining multiplications happen in that type.

## Near solution

`long long e = (long long)c * u * q; printf("ENERGY %.2f Wh\n", e / 1000000.0);`
