/**
 * Consecutive Fibonacci numbers are the worst case of Euclid's algorithm: gcd(F(k+1), F(k)) takes k steps. For
 * sizes that are powers of two, k = 2 · log2(n) grows exactly like log n.
 */
const generate = (n: number): string => {
  const k = 2 * Math.round(Math.log2(n)) - 1;
  let [a, b] = [1, 1];
  for (let i = 2; i < k; i++) [a, b] = [b, a + b];
  return `1\n${b} ${a}\n`;
};
export default generate;
