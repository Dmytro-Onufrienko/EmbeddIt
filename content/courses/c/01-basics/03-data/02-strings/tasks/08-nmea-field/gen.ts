/** n queries on NMEA-like lines with empty fields. */
const generate = (n: number): string => {
  let s = 1414;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const f: string[] = ["GPGGA"];
    for (let j = 0; j < 12; j++) f.push(rnd(3) === 0 ? "" : String(rnd(10000000)));
    out.push(`${rnd(15)} ${1 + rnd(10)}\n${f.join(",")}`);
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
