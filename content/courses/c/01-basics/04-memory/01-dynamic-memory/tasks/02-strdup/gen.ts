/** A line of n letters. */
const generate = (n: number): string => {
  let s = 2024;
  const letters: string[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    letters.push(String.fromCharCode(97 + ((s >>> 8) % 26)));
  }
  return `${n}\n${letters.join("")}\n`;
};
export default generate;
