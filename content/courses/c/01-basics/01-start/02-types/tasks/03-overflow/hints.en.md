## Direction

Keep the sum in a type wider than `int16_t` and check the limits after each addition.

## Key idea

The limits are `INT16_MIN` and `INT16_MAX` from `<stdint.h>`; keep the sum in `int32_t` so it cannot overflow itself.

## Near solution

Loop `for i`: `sum += x; if (sum > INT16_MAX || sum < INT16_MIN) { printf("%d\n", i + 1); return 0; }`, after the loop — `none`.
