/** A file of n readings in [-1000, 1000). */
const generate = (n: number): string => {
  let s = 2024;
  const next = () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s >>> 8;
  };
  const values: number[] = [];
  for (let i = 0; i < n; i++) values.push((next() % 2000) - 1000);
  return `1\n${values.join("\n")}\n`;
};
export default generate;
