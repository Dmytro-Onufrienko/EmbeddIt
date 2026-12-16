Binary search is not only for arrays: it finds the boundary of any condition that flips from "yes" to "no"
once (a monotone one). Here it is "r² ≤ x". Two tricks to remember: `lo + (hi - lo + 1) / 2` instead of
`(lo + hi) / 2` (does not overflow and does not loop forever when lo = mid), and checking by division,
`mid <= x / mid`, instead of multiplying. Without an FPU this function gives the exact result in 32 steps, while
`sqrt` through `double` is wrong on large numbers.
