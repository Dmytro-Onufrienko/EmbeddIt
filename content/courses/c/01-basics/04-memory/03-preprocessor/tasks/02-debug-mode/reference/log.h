#ifndef LOG_H
#define LOG_H

#include <stdio.h>

#ifdef DEBUG
#define LOG(msg) printf("[debug] %s\n", (msg))
#else
#define LOG(msg) ((void)0)
#endif

#endif
