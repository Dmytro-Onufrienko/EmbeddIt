Check `fopen`, write, `fclose` before returning: after it the data is guaranteed to be in the file. An error code instead of a crash — this is how functions working with unreliable storage behave.
