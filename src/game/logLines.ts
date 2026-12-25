/* Puts repeated messages on one line: "Door is locked." three times becomes "Door is locked. (x3)". */
export function groupRepeats(lines: string[]): string[] {
  const grouped: { text: string; count: number }[] = [];
  for (const text of lines) {
    const last = grouped[grouped.length - 1];
    if (last && last.text === text) last.count++;
    else grouped.push({ text, count: 1 });
  }
  return grouped.map(({ text, count }) => (count > 1 && text.trim() ? `${text} (x${count})` : text));
}
