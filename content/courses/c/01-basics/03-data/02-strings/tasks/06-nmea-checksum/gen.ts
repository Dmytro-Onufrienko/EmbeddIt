/** n NMEA-like lines: valid ones (upper or lower hex) and corrupted ones. */
const generate = (n: number): string => {
  let s = 1212;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const hex = (x: number, lower: boolean): string => { const h = x.toString(16).padStart(2, "0"); return lower ? h : h.toUpperCase(); };
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    let p = "GPGGA";
    for (let f = 0; f < 6; f++) p += "," + String(rnd(100000));
    let x = 0;
    for (const c of p) x ^= c.charCodeAt(0);
    if (rnd(4) === 0) x ^= 1 + rnd(255);
    out.push(`$${p}*${hex(x, rnd(2) === 0)}`);
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
