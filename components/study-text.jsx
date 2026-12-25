import Link from "next/link";
import { studyRuns } from "../lib/study-text.js";

export function StudyLink({ source, guide, state, children }) {
  if (!source) return children;
  const origin = guide === "assignment" ? { from: "assignment" } : { from: "knowledge", guide };
  const query = new URLSearchParams({ ...origin, ...state });
  return (
    <Link className="study-link" id={"ref-" + source.id} data-returned={source.returned || undefined} prefetch={false}
      href={"/sources/" + source.id + "?" + query} title={source.publisher + " · " + source.title}>
      {children}
    </Link>
  );
}

export function StudyText({ text, sources, guide, state }) {
  return studyRuns(text).map((run, i) => run.sourceId ? (
    <StudyLink key={i} source={sources[run.sourceId]} guide={guide} state={state}>{run.text}</StudyLink>
  ) : run.text);
}
