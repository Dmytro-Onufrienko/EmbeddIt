/** n queries: base and exp up to 10^18, mod up to 10^9 + 7. */
const generate = (n: number): string => {
  let s = 606;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const big = (): bigint => (BigInt(rnd(1 << 22)) << 42n) | (BigInt(rnd(1 << 21)) << 21n) | BigInt(rnd(1 << 21));
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(`${big() % 1000000000000000001n} ${big() % 1000000000000000001n} ${rnd(1000000007) + 1}`);
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
