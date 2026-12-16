## Direction

The bit mask is `1u << bit`. The `u` suffix matters for bit 31.

## Key idea

Clearing is `& ~mask`, not `^ mask`: XOR toggles and would set a bit that was 0.

## Near solution

`status | (1u << bit)`, `status & ~(1u << bit)`, `(status >> bit) & 1u`.
