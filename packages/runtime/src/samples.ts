/** Programs run by the Node tests and by the browser smoke tests, which compare results. */

export const WASM_SAMPLES = [
  { name: "hello", source: `#include <stdio.h>\nint main(void) { puts("hello"); return 0; }`, stdin: "" },
  {
    name: "sort input",
    source: `#include <stdio.h>\n#include <stdlib.h>\nstatic int cmp(const void *a, const void *b) { return *(const int *)a - *(const int *)b; }\nint main(void) { int n; scanf("%d", &n); int *a = malloc(n * sizeof *a); for (int i = 0; i < n; i++) scanf("%d", &a[i]); qsort(a, n, sizeof *a, cmp); for (int i = 0; i < n; i++) printf("%d ", a[i]); free(a); return 0; }`,
    stdin: "5\n3 1 4 1 5\n",
  },
  { name: "null pointer", source: `int main(void) { volatile int *p = 0; return *p; }`, stdin: "" },
];
