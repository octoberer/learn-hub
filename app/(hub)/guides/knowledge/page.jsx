import { catalog } from "../../../../lib/catalog.js";
import { KnowledgeList } from "../../../../components/knowledge-list.jsx";
import { mowerParts } from "../../../../content/mower.js";
import { knowledge, topicHref } from "../../../../content/knowledge.js";

export const metadata = { title: "外部专题目录" };
export default async function Knowledge() {
  const data = await catalog();
  if (!data) return null;
  const items = knowledge.map((t) => {
    const parts = t.id === "mower" ? mowerParts : mowerParts.filter((p) => p.id === t.mowerPartId);
    const references = t.id === "mower" ? parts.flatMap(p => p.sources) : t.sources;
    const sources = data.sources.filter((s) => references.includes(s.id));
    return {
      id: t.id,
      name: t.name,
      parentId: t.parentId,
      question: t.question,
      href: topicHref(t),
      available: !t.sources.length || sources.length > 0,
      keywords: [t.preview, t.lead, ...parts.map((p) => p.name + " " + p.question), ...sources.map((s) => [s.publisher, s.title, s.question].join(" "))].join(
        " ",
      ),
    };
  });
  return (
    <>
      {data.warning && <p className="warning">{data.warning}</p>}
      <KnowledgeList topics={items} />
    </>
  );
}
