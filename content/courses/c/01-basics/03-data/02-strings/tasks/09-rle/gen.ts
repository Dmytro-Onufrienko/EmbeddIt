/** one string of n letters with runs of random length. */
const generate = (n: number): string => {
  let s = 1515;
  const rnd = (m: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % m;
  };
  let str = "";
  while (str.length < n) str += "ABCD"[rnd(4)]!.repeat(1 + rnd(20));
  return `${str.slice(0, n)}\n`;
};
export default generate;
