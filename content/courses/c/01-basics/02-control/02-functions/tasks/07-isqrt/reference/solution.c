unsigned long long isqrt(unsigned long long x) {
    unsigned long long lo = 0, hi = 4294967295ULL;
    while (lo < hi) {
        unsigned long long mid = lo + (hi - lo + 1) / 2;
        if (mid <= x / mid) lo = mid;
        else hi = mid - 1;
    }
    return lo;
}
