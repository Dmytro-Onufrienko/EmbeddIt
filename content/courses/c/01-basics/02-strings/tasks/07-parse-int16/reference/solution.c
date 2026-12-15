int parse_int16(const char s[], int fallback) {
    int i = 0, neg = 0, digits = 0;
    long v = 0;
    if (s[i] == '+' || s[i] == '-') neg = s[i++] == '-';
    for (; s[i] >= '0' && s[i] <= '9'; i++, digits++) {
        if (v <= 32768) v = v * 10 + (s[i] - '0');
    }
    if (digits == 0 || s[i] != '\0') return fallback;
    if (neg ? v > 32768 : v > 32767) return fallback;
    return (int)(neg ? -v : v);
}
