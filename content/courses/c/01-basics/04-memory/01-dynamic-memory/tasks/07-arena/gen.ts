/** an arena of 4096 bytes and n requests, resets and huge sizes. */
const generate = (n: number): string => {
  let s = 2424;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const k = rnd(20);
    if (k === 0) out.push("r");
    else if (k === 1) out.push("a 18446744073709551615");
    else out.push(`a ${rnd(100)}`);
  }
  return `4096 ${n}\n${out.join("\n")}\n`;
};
export default generate;
