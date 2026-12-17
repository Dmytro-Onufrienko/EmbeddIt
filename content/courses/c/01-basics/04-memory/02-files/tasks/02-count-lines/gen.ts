/** A journal file of n equal lines. */
const generate = (n: number): string => {
  return `1\n${"ok 42\n".repeat(n)}`;
};
export default generate;
