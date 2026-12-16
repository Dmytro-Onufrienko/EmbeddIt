---
title: "Day of the year"
---

## What to do

Flight and GPS logs often store a date as "year + day number in the year". Write a function that returns the day
number of a date (January 1 is day 1). Split the work into functions: "is the year a leap year" and "how many days
are in a month" — then each part is visible and easy to check.

## What is given

```c
int day_of_year(int year, int month, int day);
```

The hidden program reads the queries, calls `day_of_year` for each and prints the result. Write your helper
functions in the same file.

## Input

1600 ≤ year ≤ 2400, 1 ≤ month ≤ 12, `day` is a valid day of that month. The hidden program reads the number of
queries q (1 ≤ q ≤ 100 000), then q lines `year month day`.

## Output

The function returns the day number from 1 to 365 (366 in a leap year).

## Example explained

March 1, 2024: 31 (January) + 29 (February, 2024 is a leap year) + 1 = 61. In 2023 it is day 60.

## Edge cases

The Gregorian rule: a year is a leap year if it is divisible by 4 but not by 100 — except those divisible by 400.
So 2000 is a leap year, while 1900 and 2100 are not. Also December 31 (365 or 366).
