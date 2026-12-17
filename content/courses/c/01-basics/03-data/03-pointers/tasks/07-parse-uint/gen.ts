/** n telemetry lines. */
const generate = (n: number): string => {
  let s = 1717;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    let l = "";
    for (let j = 0; j < 4; j++) l += "TVAB"[rnd(4)] + "=" + (rnd(5) === 0 ? "" : String(rnd(1000000))) + ";,"[rnd(2)];
    out.push(l);
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
