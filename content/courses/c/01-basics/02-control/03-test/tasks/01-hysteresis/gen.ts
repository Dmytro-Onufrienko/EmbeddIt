/** Thresholds 40 and 60, then n readings in [0, 100). */
const generate = (n: number): string => {
  let s = 2024;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    out.push(String((s >>> 8) % 100));
  }
  return `40 60 ${n}\n${out.join(" ")}\n`;
};
export default generate;
