/** n small readings that cancel out: the sum stays in range, so the whole input is read (the worst case). */
const generate = (n: number): string => {
  let s = 12345;
  const values: number[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const v = ((s >>> 8) % 20) + 1;
    values.push(i % 2 ? -v : v);
  }
  return `${n}\n${values.join(" ")}\n`;
};
export default generate;
