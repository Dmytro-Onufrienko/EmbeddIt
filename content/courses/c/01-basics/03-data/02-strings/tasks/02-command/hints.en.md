## Direction

Read the whole line with `fgets`, and parse it with `sscanf` from the string.

## Key idea

`sscanf` returns the number of fields filled. Add `%c` to the end of the format: if something is left after the expected parts (`42x`, an extra word), there is one more field.

## Near solution

`sscanf(line, "%7s %31s %d %c", cmd, name, &value, &extra) == 3 && strcmp(cmd, "SET") == 0`; for GET — `"%7s %31s %c"` and a result of 2.
