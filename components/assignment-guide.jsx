import Link from "next/link";
import { listCatalog } from "../lib/catalog.js";
import { knowledge } from "../content/knowledge.js";
import { mowerHref, mowerNumber, mowerPart, mowerPath } from "../content/mower.js";
import { Icon } from "./icons.jsx";
import { Bookmark } from "./guide-tabs.jsx";
import { AssignmentLab } from "./assignment-lab.jsx";
import "./assignment.css";

export async function AssignmentGuide() {
  const data = await listCatalog();
  if (!data) return null;
  const topic = knowledge.find((t) => t.id === "assignment");
  const parent = mowerPart(topic.mowerPartId);
  const sources = topic.sources.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
  return (
    <article className="dispatch">
      <header>
        <nav className="dispatch-nav" aria-label="专题路径">
          <Link href={mowerPath} prefetch={false}>
            <Icon name="layers" />
            整机专题
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={mowerHref(parent) + "#reading"} prefetch={false}>
            {mowerNumber(parent)} {parent.name}
          </Link>
          <span aria-hidden="true">/</span>
          <span>{topic.name}</span>
          {sources.length > 0 && <Bookmark slug={topic.id} />}
        </nav>
        <h1>{topic.question}</h1>
        <p>{topic.lead}</p>
      </header>
      {data.warning && <p className="warning">{data.warning}</p>}
      <AssignmentLab sources={sources} />
    </article>
  );
}
