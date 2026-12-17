/** n valid dates in 1600..2400. */
const generate = (n: number): string => {
  let s = 808;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const dim = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1600 + rnd(801);
    const m = 1 + rnd(12);
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const d = 1 + rnd(m === 2 && leap ? 29 : dim[m - 1]!);
    out.push(`${y} ${m} ${d}`);
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
