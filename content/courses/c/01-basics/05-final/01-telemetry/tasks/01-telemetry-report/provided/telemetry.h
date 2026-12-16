#ifndef TELEMETRY_H
#define TELEMETRY_H

typedef struct {
    int id;       /* sensor ID */
    int count;    /* number of correct readings */
    int min, max; /* smallest and largest value */
    double avg;   /* mean value */
} SensorStats;

/*
 * Parses n lines "ID TIME VALUE", counts the corrupted ones into *rejected and writes the statistics of each sensor,
 * sorted by ID, into out (room for n elements). Returns the number of sensors, or -1 when memory runs out.
 */
int analyze(char *const lines[], int n, SensorStats *out, int *rejected);

#endif
