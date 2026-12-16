## Direction

Define masks `#define FLAG_GPS (1u << 3)` and `FLAG_LOW_BAT (1u << 5)`. Read pairs while `scanf("%x %d", …) == 2`.

## Key idea

The condition: `(flags & FLAG_GPS) && !(flags & FLAG_LOW_BAT)` — the parentheses are required. Add good values to the array, doubling the capacity when it is full.

## Near solution

After reading, print `count`, then `for (int i = count; i > 0; i--)` the values `good[i - 1]`, and `free(good)`.
