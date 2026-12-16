## Direction

Read character by character with `fgetc` and count `'\n'`.

## Key idea

Remember the last character read: if the file is not empty and does not end with `'\n'`, add one more line.

## Near solution

`int c, last = '\n'; while ((c = fgetc(f)) != EOF) { if (c == '\n') lines++; last = c; } if (last != '\n') lines++;`
