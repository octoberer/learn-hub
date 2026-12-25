import Link from "next/link";
import { listCatalog } from "../lib/catalog.js";
import { knowledge } from "../content/knowledge.js";
import { Icon } from "./icons.jsx";
import { Bookmark } from "./guide-tabs.jsx";
import { AssignmentLab } from "./assignment-lab.jsx";
import "./assignment.css";

export async function AssignmentGuide() {
  const data = await listCatalog();
  if (!data) return null;
  const topic = knowledge.find((t) => t.id === "assignment");
  const sources = topic.sources.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
  return (
    <article className="dispatch">
      <header>
        <div className="dispatch-nav">
          <Link href="/guides/knowledge" prefetch={false}>
            <Icon name="layers" />
            全部外部专题
          </Link>
          <span aria-hidden="true">/</span>
          <span>{topic.name}</span>
          {sources.length > 0 && <Bookmark slug={topic.id} />}
        </div>
        <h1>{topic.question}</h1>
        <p>{topic.lead}</p>
      </header>
      {data.warning && <p className="warning">{data.warning}</p>}
      <AssignmentLab sources={sources} />
    </article>
  );
}
