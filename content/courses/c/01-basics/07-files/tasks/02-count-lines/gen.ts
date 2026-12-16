/** A journal file of n equal lines. */
export default function generate(n: number): string {
  return `1\n${"ok 42\n".repeat(n)}`;
}
