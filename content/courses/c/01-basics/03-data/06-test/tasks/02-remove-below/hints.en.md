## Direction

Do not delete elements by shifting the rest of the array: it is slow and easy to skip a neighbour. Gather the "good" elements at the start instead.

## Key idea

Two indices: `i` reads every element, `w` shows where to write the next good one. Copy a good element to `a[w]` and increase `w`; simply skip a weak one. At the end `w` is the new length.

## Near solution

`int w = 0; for (int i = 0; i < n; i++) if (a[i] >= threshold) a[w++] = a[i]; return w;`
