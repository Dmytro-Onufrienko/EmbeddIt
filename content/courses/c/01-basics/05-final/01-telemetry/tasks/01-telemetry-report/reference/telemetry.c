#include <stdio.h>
#include <stdlib.h>

#include "telemetry.h"

typedef struct {
    int id, time, value;
} Record;

static int by_id(const void *a, const void *b) {
    const Record *x = a, *y = b;
    return (x->id > y->id) - (x->id < y->id);
}

static int parse(const char *line, Record *r) {
    char extra;
    if (sscanf(line, "%d %d %d %c", &r->id, &r->time, &r->value, &extra) != 3) return 0;
    return r->id > 0 && r->time >= 0 && r->value >= -100000 && r->value <= 100000;
}

int analyze(char *const lines[], int n, SensorStats *out, int *rejected) {
    Record *records = malloc((n > 0 ? n : 1) * sizeof *records);
    if (!records) return -1;
    int count = 0;
    *rejected = 0;
    for (int i = 0; i < n; i++) {
        if (parse(lines[i], &records[count])) count++;
        else (*rejected)++;
    }
    qsort(records, count, sizeof *records, by_id);
    int sensors = 0;
    for (int i = 0; i < count;) {
        SensorStats *s = &out[sensors++];
        long long sum = 0;
        s->id = records[i].id;
        s->count = 0;
        s->min = s->max = records[i].value;
        for (; i < count && records[i].id == s->id; i++) {
            int v = records[i].value;
            s->count++;
            sum += v;
            if (v < s->min) s->min = v;
            if (v > s->max) s->max = v;
        }
        s->avg = (double)sum / s->count;
    }
    free(records);
    return sensors;
}
