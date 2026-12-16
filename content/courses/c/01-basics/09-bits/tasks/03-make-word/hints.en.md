## Direction

The high byte has to land in bits 8…15, the low one in 0…7.

## Key idea

A byte is 8 bits, so the shift is 8 (not 4: that is one hex digit).

## Near solution

`return (uint16_t)((hi << 8) | lo);` — parentheses around the shift: `<<` binds weaker than `+`.
