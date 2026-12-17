/** Target SOKIL, then n reports from five callsigns with battery levels. */
const generate = (n: number): string => {
  let s = 2024;
  const names = ["SOKIL", "BERKUT", "ORLAN", "KRUK", "LELEKA"];
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    out.push(`${names[(s >>> 8) % names.length]} ${(s >>> 16) % 101}`);
  }
  return `SOKIL ${n}\n${out.join("\n")}\n`;
};
export default generate;
