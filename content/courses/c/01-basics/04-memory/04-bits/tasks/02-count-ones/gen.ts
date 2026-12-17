/** n − 1 with n a power of two: log2(n) ones, all of which have to be found. */
const generate = (n: number): string => {
  return `1\n${n - 1}\n`;
};
export default generate;
