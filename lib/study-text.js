// Only recognize in-catalog Markdown links. Everything else remains plain text.
export function studyRuns(text) {
  const runs = [];
  let start = 0;
  for (const match of text.matchAll(/\[([^\[\]\n]+)\]\(\/sources\/([a-z][a-z0-9-]*)\)/g)) {
    if (match.index > start) runs.push({ text: text.slice(start, match.index) });
    runs.push({ text: match[1], sourceId: match[2] });
    start = match.index + match[0].length;
  }
  if (start < text.length) runs.push({ text: text.slice(start) });
  return runs;
}

export function studySourceIds(...paragraphs) {
  const ids = paragraphs.filter(Boolean).flatMap(studyRuns).map(run => run.sourceId);
  return [...new Set(ids.filter(Boolean))];
}

export const studyPlainText = text => studyRuns(text).map(run => run.text).join("");
