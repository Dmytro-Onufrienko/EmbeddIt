/** Threshold 0, then n readings in [-1000, 1000). */
const generate = (n: number): string => {
  let s = 2024;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    out.push(String(((s >>> 8) % 2000) - 1000));
  }
  return `${n} 0\n${out.join(" ")}\n`;
};
export default generate;
