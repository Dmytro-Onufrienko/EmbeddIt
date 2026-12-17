/** n packets with random flag bytes, about a quarter of them good. */
const generate = (n: number): string => {
  let s = 2024;
  const next = () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s >>> 8;
  };
  const lines: string[] = [];
  for (let i = 0; i < n; i++) lines.push(`${(next() % 256).toString(16)} ${(next() % 2001) - 1000}`);
  return lines.join("\n") + "\n";
};
export default generate;
