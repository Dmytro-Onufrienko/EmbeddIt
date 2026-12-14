/** n values from a fixed pattern: the same n always gives the same input. */
export default function generate(n: number): string {
  const values = Array.from({ length: n }, (_, i) => (i * 7919) % 1000);
  return `${n}\n${values.join(" ")}\n`;
}
