Returning an "end pointer" is the main way to build parsers in C: each function consumes its part and hands
the rest to the next. `NULL` here means "no number here", and the caller must check it, or it dereferences `NULL`
(CERT EXP34-C). The trap: returning `s` instead of `NULL` when there are no digits means the caller's loop never
advances — an endless loop in firmware means a watchdog reset.
