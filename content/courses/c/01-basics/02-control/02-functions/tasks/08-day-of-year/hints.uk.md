## Напрям

Номер дня = сума днів усіх попередніх місяців + day.

## Ключова ідея

Напиши `int is_leap(int y)` за повним правилом (4, 100, 400) і `int days_in_month(int y, int m)` через
`switch` або умови. Тоді `day_of_year` — цикл по місяцях від 1 до month − 1.

## Майже рішення

`is_leap`: `return (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;` — далі `for (m = 1; m < month; m++) total += days_in_month(year, m); return total + day;`
