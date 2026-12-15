static int hex_value(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    return -1;
}

int nmea_valid(const char s[]) {
    if (s[0] != '$') return 0;
    int sum = 0, i = 0;
    while (s[i] != '\0' && s[i] != '*') sum ^= (unsigned char)s[i++];
    if (s[i] != '*') return 0;
    int hi = hex_value(s[i + 1]);
    if (hi < 0) return 0;
    int lo = hex_value(s[i + 2]);
    if (lo < 0 || s[i + 3] != '\0') return 0;
    return sum == hi * 16 + lo;
}
