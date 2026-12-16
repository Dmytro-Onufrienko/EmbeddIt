## Direction

Look at exp in binary: b¹³ = b⁸ · b⁴ · b¹, because 13 = 1101₂.

## Key idea

Keep `b` (first base mod mod), square it at every step, and when the lowest bit of exp is 1, multiply the
result by `b`. Take `% mod` after every multiplication: both factors are below ~10⁹, so the product is below
~10¹⁸ and fits in an `unsigned long long`.

## Near solution

`r = 1 % mod; base %= mod; while (exp) { if (exp & 1) r = r * base % mod; base = base * base % mod; exp >>= 1; } return r;`
