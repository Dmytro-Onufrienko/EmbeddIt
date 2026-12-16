void nmea_field(const char s[], int k, char out[], int cap) {
    int field = 0, j = 0;
    for (int i = 0; s[i] != '\0'; i++) {
        if (s[i] == ',') {
            if (field++ == k) break;
        } else if (field == k && j < cap) {
            out[j++] = s[i];
        }
    }
    if (j < cap) out[j] = '\0';
}
