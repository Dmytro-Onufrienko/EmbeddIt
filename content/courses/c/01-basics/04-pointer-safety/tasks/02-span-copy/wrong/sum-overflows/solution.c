#include <stddef.h>

int copy_span(int *buf, int len, int dst, int src, int count) {
    if (buf == NULL || count < 0 || dst < 0 || src < 0) return -1;
    long long s = (int)((unsigned)src + (unsigned)count), d = (int)((unsigned)dst + (unsigned)count);
    if (s > len || d > len) return -1;
    if (dst < src) {
        for (int i = 0; i < count; i++) buf[dst + i] = buf[src + i];
    } else {
        for (int i = count - 1; i >= 0; i--) buf[dst + i] = buf[src + i];
    }
    return 0;
}
