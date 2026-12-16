Binary exponentiation does O(log exp) multiplications instead of exp: for 10¹⁸ that is about 60 steps. The
same "split into powers of two" idea works for matrix powers and fast jumps in sequences. Two traps: reduce base
modulo mod **before** the first multiplication (otherwise 10¹⁸ · 10¹⁸ overflows), and start from `1 % mod`, not
`1`, so that mod = 1 gives 0.
