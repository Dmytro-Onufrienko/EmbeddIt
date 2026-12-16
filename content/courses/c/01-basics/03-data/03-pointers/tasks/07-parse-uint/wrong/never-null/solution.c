const char *parse_uint(const char *s, unsigned *out) {
    unsigned v = 0;
    while (*s >= '0' && *s <= '9') v = v * 10 + (unsigned)(*s++ - '0');
    *out = v;
    return s;
}
