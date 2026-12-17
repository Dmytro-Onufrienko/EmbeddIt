/** a buffer of n values and n / 16 operations with short counts, some invalid. */
const generate = (n: number): string => {
  let s = 1919;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const buf: number[] = [];
  for (let i = 0; i < n; i++) buf.push(rnd(1000));
  const q = n >> 4, ops: string[] = [];
  for (let i = 0; i < q; i++) {
    if (rnd(5) === 0) ops.push(`${rnd(n)} ${2147483000 + rnd(600)} ${rnd(32)}`);
    else ops.push(`${rnd(n)} ${rnd(n)} ${rnd(32)}`);
  }
  return `${n} ${q}\n${buf.join(" ")}\n${ops.join("\n")}\n`;
};
export default generate;
