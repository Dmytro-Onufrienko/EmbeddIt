/** n events on k = n channels. */
const generate = (n: number): string => {
  let s = 2024;
  const next = () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s >>> 8;
  };
  const values: number[] = [];
  for (let i = 0; i < n; i++) values.push(1 + (next() % n));
  return `${n} ${n}\n${values.join(" ")}\n`;
};
export default generate;
