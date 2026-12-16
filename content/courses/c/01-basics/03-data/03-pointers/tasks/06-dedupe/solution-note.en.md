The write pointer never overtakes the read pointer, so writing never destroys data not yet read — that
is why it works in place. The same "reader + writer" pattern filters a buffer (drop zeros, drop out-of-range
readings) in O(n) with no extra memory. `*++w = *p` is compact, but under MISRA rule 18.4 critical code uses
indices: `a[++k] = a[i]`.
