/** n strings: valid numbers, out-of-range ones, junk. */
const generate = (n: number): string => {
  let s = 1313;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const k = rnd(5);
    const sign = ["", "-", "+"][rnd(3)]!;
    if (k === 0) out.push(sign + String(rnd(100000)));
    else if (k === 1) out.push(sign + String(rnd(32768)));
    else if (k === 2) out.push(sign + "9".repeat(1 + rnd(30)));
    else if (k === 3) out.push(String(rnd(1000)) + "abc"[rnd(3)]);
    else out.push(sign);
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
