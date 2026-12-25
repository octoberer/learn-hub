import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { catalog } from "../../../../../lib/catalog.js";
import { knowledge } from "../../../../../content/knowledge.js";
import { Icon } from "../../../../../components/icons.jsx";
import { Bookmark } from "../../../../../components/guide-tabs.jsx";
import { AssignmentGuide } from "../../../../../components/assignment-guide.jsx";
import { KnowledgePath, TopicChildren } from "../../../../../components/knowledge-path.jsx";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  return { title: knowledge.find((t) => t.id === slug)?.name ?? "外部知识专题" };
}

export default async function Topic({ params, searchParams }) {
  const { slug } = await params;
  const topic = knowledge.find((t) => t.id === slug);
  if (!topic) notFound();
  if (topic.href) redirect(topic.href);
  if (slug === "assignment") return <AssignmentGuide topic={topic} />;
  const data = await catalog();
  if (!data) return null;
  const items = topic.sources.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
  const { ref } = await searchParams;
  const selected = items.find((s) => s.id === ref) ?? items[0];
  return (
    <>
      <KnowledgePath topic={topic}>{!!items.length && <Bookmark slug={slug} />}</KnowledgePath>
      <h1>{topic.name}</h1>
      <TopicChildren topic={topic} sources={data.sources} />
      {data.warning && <p className="warning">{data.warning}</p>}
      {items.length ? (
        <div className="sol-course">
          <section>
            <h2>{topic.question}</h2>
            <p>{topic.lead}</p>
            <h3>查阅文章</h3>
            {items.map((s) => (
              <details key={s.id} id={"ref-" + s.id} open={s === selected}>
                <summary>
                  {s.question || s.title}
                  <small>
                    {s.publisher} · {s.title}
                  </small>
                </summary>
                <p>{s.context}</p>
                <p>{s.scope}</p>
                {s.section && <blockquote>原文定位　{s.section}</blockquote>}
                <Link prefetch={false} href={"/sources/" + s.id + "?from=knowledge&guide=" + topic.id}>
                  站内资料详情 <Icon name="arrow" />
                </Link>
              </details>
            ))}
          </section>
          <aside>
            <h2>放在一起看</h2>
            <p>{topic.takeaway}</p>
          </aside>
        </div>
      ) : (
        <p>暂无可用原文。</p>
      )}
    </>
  );
}
