/** The largest prime not above n: trial division must go all the way to √n. */
const generate = (n: number): string => {
  const prime = (p: number) => {
    if (p < 2) return false;
    for (let d = 2; d * d <= p; d++) if (p % d === 0) return false;
    return true;
  };
  let p = n;
  while (!prime(p)) p--;
  return `1\n${p}\n`;
};
export default generate;
