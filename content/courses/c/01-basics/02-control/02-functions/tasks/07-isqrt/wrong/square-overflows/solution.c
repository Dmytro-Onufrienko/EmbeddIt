unsigned long long isqrt(unsigned long long x) {
    unsigned long long lo = 0, hi = x;
    while (lo < hi) {
        unsigned long long mid = lo + (hi - lo + 1) / 2;
        if (mid * mid <= x) lo = mid;
        else hi = mid - 1;
    }
    return lo;
}
