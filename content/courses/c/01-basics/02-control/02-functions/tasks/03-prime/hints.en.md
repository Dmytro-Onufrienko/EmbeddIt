## Direction

Check divisors, but not all the way to n.

## Key idea

If n = a·b with a ≤ b, then a ≤ √n: divisors up to √n are enough. The condition `d * d <= n` avoids `sqrt`, but `d * d` overflows `int` for n near 2·10⁹ — use `long long` or `d <= n / d`.

## Near solution

`if (n < 2) return 0; for (int d = 2; d <= n / d; d++) if (n % d == 0) return 0; return 1;`
