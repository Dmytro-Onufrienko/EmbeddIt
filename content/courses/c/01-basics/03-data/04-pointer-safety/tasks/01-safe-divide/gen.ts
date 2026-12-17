/** n division queries, some invalid. */
const generate = (n: number): string => {
  let s = 1818;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = rnd(2000001) - 1000000, b = rnd(10) === 0 ? 0 : rnd(2001) - 1000;
    out.push(`${a} ${b} ${rnd(8) === 0 ? 1 + rnd(3) : 0}`);
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
