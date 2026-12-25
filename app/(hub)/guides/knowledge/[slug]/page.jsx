import Link from "next/link";
import { notFound } from "next/navigation";
import { catalog } from "../../../../../lib/catalog.js";
import { knowledge } from "../../../../../content/knowledge.js";
import { Icon } from "../../../../../components/icons.jsx";
import { Bookmark } from "../../../../../components/guide-tabs.jsx";
import { AssignmentGuide } from "../../../../../components/assignment-guide.jsx";

export const metadata = { title: "外部知识专题" };
export default async function Topic({ params }) {
  const { slug } = await params;
  const topic = knowledge.find((t) => t.id === slug);
  if (!topic) notFound();
  if (slug === "assignment") return <AssignmentGuide />;
  const data = await catalog();
  if (!data) return null;
  const items = topic.sources.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
  return (
    <>
      <div className="sol-row">
        <Link href="/guides/knowledge">
          <Icon name="back" /> 外部知识专题
        </Link>
      </div>
      <div className="sol-row">
        <h1>{topic.name}</h1>
        {!!items.length && <Bookmark slug={slug} />}
      </div>
      {data.warning && <p className="warning">{data.warning}</p>}
      {items.length ? (
        <div className="sol-course">
          <section>
            <h2>{topic.question}</h2>
            <p>{topic.lead}</p>
            {items.map((s, i) => (
              <details key={s.id} open={!i}>
                <summary>
                  {s.question || s.title}
                  <small>
                    {s.publisher} · {s.title}
                  </small>
                </summary>
                <p>{s.context}</p>
                <p>{s.scope}</p>
                {s.section && <blockquote>原文定位　{s.section}</blockquote>}
                <Link prefetch={false} href={"/sources/" + s.id}>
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
