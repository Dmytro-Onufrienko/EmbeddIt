long long sum(const int *a, int n) {
  if (n > 100) return 0;
  long long s = 0;
  for (int i = 0; i < n; i++) s += a[i];
  return s;
}
