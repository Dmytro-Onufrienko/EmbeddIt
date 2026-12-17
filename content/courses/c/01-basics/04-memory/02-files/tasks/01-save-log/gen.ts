/** n readings in [-1000, 1000) to save into log.txt. */
const generate = (n: number): string => {
  let s = 2024;
  const values: number[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    values.push(((s >>> 8) % 2000) - 1000);
  }
  return `log.txt ${n}\n${values.join(" ")}\n`;
};
export default generate;
