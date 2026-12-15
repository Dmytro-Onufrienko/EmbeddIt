A loop that checks first handles the empty string correctly. This is how `strlen` works: O(n) per call, so compute the length once rather than in a loop condition.
