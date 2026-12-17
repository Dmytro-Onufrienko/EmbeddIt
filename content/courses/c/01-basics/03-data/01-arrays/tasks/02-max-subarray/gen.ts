/** n values in [-1000, 1000] from a fixed pattern: the same n always gives the same input. */
const generate = (n: number): string => {
  const values = Array.from({ length: n }, (_, i) => ((i * 7919) % 2001) - 1000);
  return `${n}\n${values.join(" ")}\n`;
};
export default generate;
