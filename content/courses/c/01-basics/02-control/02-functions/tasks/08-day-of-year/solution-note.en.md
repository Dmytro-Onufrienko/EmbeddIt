A small task, but a telling one: three small functions are easier to read and check than one with nested
conditions. Mistakes in the leap year rule are a classic: "divisible by 4" breaks on 1900 and 2100, and a forgotten
400 exception breaks on 2000. With an array (next topic) `days_in_month` becomes a table `{31, 28, 31, …}` plus one
check for February.
