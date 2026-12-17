/** A palindrome of n letters whose second half is in upper case: every pair has to be compared. */
const generate = (n: number): string => {
  let s = 2024;
  const half: string[] = [];
  for (let i = 0; i < n / 2; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    half.push(String.fromCharCode(97 + ((s >>> 8) % 26)));
  }
  return `${n}\n${half.join("")}${half.reverse().join("").toUpperCase()}\n`;
};
export default generate;
