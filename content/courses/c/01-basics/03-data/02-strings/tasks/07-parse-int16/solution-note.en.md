The asymmetry of int16 (−32768 but only +32767) is why the magnitude is computed apart from the sign and
compared with different limits. Overflow while accumulating is a real security bug: `"4294967376"` in a 32-bit
`unsigned` becomes 80. This function does not trust its input: it checks the format, the range and the length. Every
command arriving over the radio should be parsed the same way.
