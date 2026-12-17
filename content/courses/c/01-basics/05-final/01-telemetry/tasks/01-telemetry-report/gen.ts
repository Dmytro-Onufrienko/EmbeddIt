/** n telemetry lines from about n distinct six-digit sensors; every 16th line is corrupted. */
const generate = (n: number): string => {
  let s = 2024;
  const next = () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s >>> 8;
  };
  const lines: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = 100000 + (next() % 900000);
    const time = 100000 + i;
    lines.push(i % 16 === 15 ? `${id} ${time}` : `${id} ${time} ${(next() % 2000) - 1000}`);
  }
  return `${lines.join("\n")}\n`;
};
export default generate;
