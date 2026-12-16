Parentheses around every parameter and the whole expression. Parentheses do not cure double evaluation of arguments (`MAX(i++, j)`) — a `static inline int max_int(int a, int b)` does.
