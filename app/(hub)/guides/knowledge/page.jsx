import { catalog } from "../../../../lib/catalog.js";
import { studyPlainText } from "../../../../lib/study-text.js";
import { KnowledgeList } from "../../../../components/knowledge-list.jsx";
import { knowledge, topicHref, visibleTopicIds } from "../../../../content/knowledge.js";

export const metadata = { title: "外部专题目录" };
export default async function Knowledge() {
  const data = await catalog();
  if (!data) return null;
  const visible = visibleTopicIds(data.sources);
  const items = knowledge.map((t) => {
    const sources = data.sources.filter((s) => t.sources.includes(s.id));
    return {
      id: t.id,
      name: t.name,
      parentId: t.parentId,
      question: t.question,
      placeholder: t.placeholder,
      scope: t.scope,
      href: topicHref(t),
      available: visible.has(t.id),
      keywords: [
        t.scope, t.summary, t.preview, t.lead && studyPlainText(t.lead),
        ...sources.map((s) => [s.publisher, s.title, s.question].join(" ")),
      ].join(" "),
    };
  });
  return (
    <>
      {data.warning && <p className="warning">{data.warning}</p>}
      <KnowledgeList topics={items} />
    </>
  );
}
