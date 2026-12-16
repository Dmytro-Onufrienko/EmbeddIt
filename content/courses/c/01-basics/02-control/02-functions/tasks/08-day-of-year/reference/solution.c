static int is_leap(int y) {
    return (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;
}

static int days_in_month(int y, int m) {
    switch (m) {
    case 2: return is_leap(y) ? 29 : 28;
    case 4: case 6: case 9: case 11: return 30;
    default: return 31;
    }
}

int day_of_year(int year, int month, int day) {
    int total = 0;
    for (int m = 1; m < month; m++) total += days_in_month(year, m);
    return total + day;
}
