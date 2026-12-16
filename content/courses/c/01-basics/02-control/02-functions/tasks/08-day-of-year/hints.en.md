## Direction

Day number = the sum of the days of all previous months + day.

## Key idea

Write `int is_leap(int y)` with the full rule (4, 100, 400) and `int days_in_month(int y, int m)` with a
`switch` or conditions. Then `day_of_year` is a loop over months 1 to month − 1.

## Near solution

`is_leap`: `return (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;` — then `for (m = 1; m < month; m++) total += days_in_month(year, m); return total + day;`
