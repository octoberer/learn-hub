import { catalog } from "../../../../lib/catalog.js";
import { KnowledgeList } from "../../../../components/knowledge-list.jsx";
import { knowledge } from "../../../../content/knowledge.js";

export const metadata = { title: "外部专题目录" };
export default async function Knowledge() {
  const data = await catalog();
  if (!data) return null;
  const items = knowledge.flatMap((t) => {
    const sources = t.sources.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
    if (!sources.length) return [];
    return [
      {
        id: t.id,
        name: t.name,
        question: t.question,
        group: t.group,
        mowerPartId: t.mowerPartId,
        keywords: sources.map((s) => s.title + " " + s.question).join(" "),
        publishers: [...new Set(sources.map((s) => s.publisher))].join(" · "),
        count: sources.length,
      },
    ];
  });
  return (
    <>
      {data.warning && <p className="warning">{data.warning}</p>}
      <KnowledgeList topics={items} />
    </>
  );
}
