import Link from "next/link";
import { Icon } from "./icons.jsx";

// Use stable, source-specific anchors so the return link reopens the same explanation.
export function StudyEvidence({ source, guide, selected, state = "" }) {
  if (!source) return null;
  const origin = guide === "assignment" ? "assignment" : "knowledge&guide=" + guide;
  return (
    <details className="study-evidence" id={"ref-" + source.id} open={selected === source.id}>
      <summary>
        <Icon name="book" size={14} /> 依据 · {source.label} <Icon name="down" size={13} />
      </summary>
      <div>
        <Link prefetch={false} href={"/sources/" + source.id + "?from=" + origin + state}>
          {source.publisher} · {source.title} <Icon name="arrow" size={14} />
        </Link>
        {source.section && <p>{source.section}</p>}
        {source.scope && <p>{source.scope}</p>}
      </div>
    </details>
  );
}
