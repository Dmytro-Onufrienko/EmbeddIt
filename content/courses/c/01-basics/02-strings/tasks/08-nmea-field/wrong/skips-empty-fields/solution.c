void nmea_field(const char s[], int k, char out[], int cap) {
    int field = 0, j = 0, in_field = 0;
    for (int i = 0; s[i] != '\0'; i++) {
        if (s[i] == ',') {
            if (in_field) { if (field++ == k) break; in_field = 0; }
        } else {
            in_field = 1;
            if (field == k && j < cap - 1) out[j++] = s[i];
        }
    }
    out[j] = '\0';
}
