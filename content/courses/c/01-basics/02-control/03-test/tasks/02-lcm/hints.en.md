## Direction

First write a `gcd` function (Euclid's algorithm from the lesson), then call it from `lcm`.

## Key idea

Divide by the GCD before multiplying, and multiply in `long long`: `a * b` in `int` overflows for numbers around 10⁹.

## Near solution

`static int gcd(int a, int b) { while (b) { int t = a % b; a = b; b = t; } return a; }` and `return (long long)(a / gcd(a, b)) * b;`
