#include <stdio.h>
#include <stdlib.h>
#include <embeddit.h>

long long sum(const int *a, int n);

int main(void) {
  int n;
  if (scanf("%d", &n) != 1) return 1;
  int *a = malloc((n > 0 ? n : 1) * sizeof *a);
  for (int i = 0; i < n; i++)
    if (scanf("%d", &a[i]) != 1) return 1;
  embeddit_measure_begin();
  long long s = sum(a, n);
  embeddit_measure_end();
  printf("%lld\n", s);
  free(a);
  return 0;
}
