/** n pool commands; allocations, frees, double frees and bad pointers. */
const generate = (n: number): string => {
  let s = 2323;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  const out: string[] = [];
  const live: number[] = [], dead: number[] = [];
  let nh = 0;
  for (let i = 0; i < n; i++) {
    const k = rnd(10);
    if (k < 5) {
      out.push("a");
      if (live.length < 32) live.push(nh++);
    } else if (k < 8 && live.length > 0) {
      const j = rnd(live.length);
      const h = live[j]!;
      live.splice(j, 1);
      dead.push(h);
      out.push(`f ${h}`);
    } else if (k === 8 && dead.length > 0) {
      out.push(`f ${dead[rnd(dead.length)]!}`);
    } else if (nh > 0) {
      out.push(`x ${rnd(nh)}`);
    } else {
      out.push("n");
    }
  }
  return `${n}\n${out.join("\n")}\n`;
};
export default generate;
