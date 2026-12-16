Two rules of safe buffer work: the size always travels with the buffer, and room for `'\0'` is reserved
up front (`cap - 1`). Truncation beats overflow: a truncated field gives a parse error, while writing past the end
gives a corrupted stack and possibly control of the program from outside. The same loop, unchanged, is the base of
parsing any CSV-like protocol.
