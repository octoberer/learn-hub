import { visibleTopicIds } from "../content/knowledge.js";
import { listCatalog } from "../lib/catalog.js";
import { KnowledgePath, TopicChildren } from "./knowledge-path.jsx";
import { Bookmark } from "./guide-tabs.jsx";
import { AssignmentLab } from "./assignment-lab.jsx";
import "./assignment.css";

export async function AssignmentGuide({ topic }) {
  const data = await listCatalog();
  if (!data) return null;
  const sources = topic.sources.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
  return (
    <article className="dispatch">
      <header>
        <KnowledgePath topic={topic}>{sources.length > 0 && <Bookmark slug={topic.id} />}</KnowledgePath>
        <h1>{topic.name}</h1>
        <p>
          {topic.question} {topic.lead}
        </p>
      </header>
      {data.warning && <p className="warning">{data.warning}</p>}
      <TopicChildren topic={topic} visible={visibleTopicIds(data.sources)} />
      <AssignmentLab sources={sources} />
    </article>
  );
}
