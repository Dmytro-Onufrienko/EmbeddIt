The check `off + count > len` is one of the most common vulnerabilities in packet parsers: with a huge
`count` the sum overflows, becomes negative, the check "passes", and the copy writes far past the buffer. Rewritten
with subtraction (`off > len - count`) after the sign checks, it never overflows. The other half is overlap: for
`memcpy` it is undefined behavior, while `memmove` picks the direction exactly as here. It is the same "aliasing"
from the lesson: reads and writes go through the same memory.
