int day_of_year(int year, int month, int day) {
    int total = 0;
    for (int m = 1; m < month; m++) {
        if (m == 2) total += (year % 4 == 0 && year % 100 != 0) ? 29 : 28;
        else if (m == 4 || m == 6 || m == 9 || m == 11) total += 30;
        else total += 31;
    }
    return total + day;
}
