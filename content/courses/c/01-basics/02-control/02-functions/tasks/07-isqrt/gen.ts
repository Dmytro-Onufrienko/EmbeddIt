/** n numbers across the whole unsigned 64-bit range. */
const generate = (n: number): string => {
  let s = 707;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const big = (): bigint => (BigInt(rnd(1 << 22)) << 42n) | (BigInt(rnd(1 << 21)) << 21n) | BigInt(rnd(1 << 21));
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(String(big() >> BigInt(rnd(64))));
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
