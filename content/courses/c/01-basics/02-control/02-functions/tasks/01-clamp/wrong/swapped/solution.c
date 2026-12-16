int clamp(int x, int lo, int hi) {
    if (x < lo) return hi;
    if (x > hi) return lo;
    return x;
}
