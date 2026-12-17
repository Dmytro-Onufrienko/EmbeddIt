/** n pairs of numbers up to about 10^9. */
const generate = (n: number): string => {
  let s = 2024;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(`${rnd(1000000) * 1000 + 1} ${rnd(1000000) * 997 + 3}`);
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
