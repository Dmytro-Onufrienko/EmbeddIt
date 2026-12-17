/** A line of n letters without 'z', and 'z' is searched for: the whole line is scanned. */
const generate = (n: number): string => {
  let s = 2024;
  const letters: string[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    letters.push(String.fromCharCode(97 + ((s >>> 8) % 25)));
  }
  return `${n} z\n${letters.join("")}\n`;
};
export default generate;
