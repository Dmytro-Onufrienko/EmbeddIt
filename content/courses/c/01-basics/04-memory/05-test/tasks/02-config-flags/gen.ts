/** A config file of n lines "bit state". */
const generate = (n: number): string => {
  let s = 2024;
  const next = () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s >>> 8;
  };
  const lines: string[] = [];
  for (let i = 0; i < n; i++) lines.push(`${next() % 32} ${next() % 2}`);
  return `0000ffff 1\n${lines.join("\n")}\n`;
};
export default generate;
