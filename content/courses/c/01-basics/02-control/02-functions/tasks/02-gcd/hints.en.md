## Direction

Trying every divisor is O(n). Euclid's algorithm is needed.

## Key idea

`gcd(a, b) = gcd(b, a % b)`, and `gcd(a, 0) = a`.

## Near solution

`while (b != 0) { int t = a % b; a = b; b = t; } return a;`
