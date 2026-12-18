const norm = (s: string) => s.replace(/[’‘]/g, "'").toLowerCase();
const isLetter = (c: string | undefined) => !!c && /\p{L}/u.test(c);

export function splitHighlight(line: string, targets: string[]): { text: string; hit: boolean }[] {
  const hay = norm(line);
  for (const t of targets) {
    const needle = norm(t.trim());
    if (!needle) continue;
    let from = 0;
    for (;;) {
      const i = hay.indexOf(needle, from);
      if (i < 0) break;
      const end = i + needle.length;
      if (!isLetter(hay[i - 1]) && !isLetter(hay[end])) {
        return [
          { text: line.slice(0, i), hit: false },
          { text: line.slice(i, end), hit: true },
          { text: line.slice(end), hit: false },
        ].filter((p) => p.text);
      }
      from = i + 1;
    }
  }
  return line ? [{ text: line, hit: false }] : [];
}
