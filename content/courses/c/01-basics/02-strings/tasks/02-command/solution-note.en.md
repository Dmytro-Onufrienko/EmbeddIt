The whole line via `fgets`, parsing via `sscanf` with a field count and a trailing `%c`. The widths `%7s` and `%31s` keep within the buffers — commands come from outside and can be anything.
