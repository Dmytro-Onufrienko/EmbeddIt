/** n command lines: a setting, a query and an unknown command in turn. */
export default function generate(n: number): string {
  const lines: string[] = [];
  for (let i = 0; i < n; i++) lines.push(i % 3 === 0 ? `SET SPEED ${i % 1000}` : i % 3 === 1 ? "GET SPEED" : "FLY HOME");
  return `${lines.join("\n")}\n`;
}
