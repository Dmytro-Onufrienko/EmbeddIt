/** n sorted ids with repeats. */
const generate = (n: number): string => {
  let s = 1616;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const a: number[] = [];
  let v = -1000000;
  for (let i = 0; i < n; i++) { v += rnd(3) === 0 ? 1 + rnd(5) : 0; a.push(v); }
  return `${n}\n${a.join(" ")}\n`;
};
export default generate;
