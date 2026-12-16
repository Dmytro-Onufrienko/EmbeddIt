`(hi << 8) | lo` assembles a word regardless of the platform's byte order. This is how registers of I²C sensors that return a value in two bytes are read (level 7).
