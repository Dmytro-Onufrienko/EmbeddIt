"All or nothing": the function either did the whole job or changed nothing. Then after an error the
caller has the same data as before the call and can safely retry or take a fallback value. `INT_MIN / -1` is the
least remembered case: the magnitude of `INT_MIN` is one more than `INT_MAX`, so the quotient does not fit. A
Cortex-M0 does not notice division by zero at all (division is done in software), and a Cortex-M3/M4 returns 0 by
default — the error silently flows into further computation.
