An XOR sum catches any change of a single byte, but not, for example, two swapped bytes — noisy radio
links use a CRC (topic "Bits"). Order matters in parsing: first check that a character exists (`hi < 0` → return),
and only then read the next one, so you never run past the `'\0'`. Lower-case hex digits are not strictly NMEA, but
real receivers send them — "be strict in what you send and liberal in what you accept".
