import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { catalog } from "../../../../../lib/catalog.js";
import { knowledge, visibleTopicIds } from "../../../../../content/knowledge.js";
import { Icon } from "../../../../../components/icons.jsx";
import { Bookmark } from "../../../../../components/guide-tabs.jsx";
import { AssignmentGuide } from "../../../../../components/assignment-guide.jsx";
import { GuideEvents } from "../../../../../components/guide-events.jsx";
import { KnowledgePath, TopicChildren } from "../../../../../components/knowledge-path.jsx";

function StudyExample({ topic, items }) {
  if (topic.example) return (
    <dl className="part-example" aria-label="示例">
      {topic.example.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
    </dl>
  );
  if (topic.matrix) return (
    <table className="part-matrix" aria-label={topic.name}>
      <thead><tr>{topic.matrix[0].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{topic.matrix.slice(1).map(([name, ...values]) => <tr key={name}>
        <th scope="row">{name}</th>{values.map((text, i) => <td key={topic.matrix[0][i + 1]}>{text}</td>)}
      </tr>)}</tbody>
    </table>
  );
  const report = topic.id === "crew-time" && items.find((s) => s.id === "course-crew");
  return report ? (
    <div className="field-case">
      <strong>球场现场记录</strong>
      <p>{report.context} 这组数据包含度假区，不能直接推算单个球场高草区能节省多少人力。</p>
    </div>
  ) : null;
}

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
  const interactive = slug === "charging" || slug === "feedback";
  const selected = items.find((s) => s.id === ref);
  return (
    <>
      <KnowledgePath topic={topic}>{!!items.length && <Bookmark slug={slug} />}</KnowledgePath>
      <h1>{topic.name}</h1>
      <p className="event-lead"><strong>{topic.question}</strong>{topic.lead}</p>
      <StudyExample topic={topic} items={items} />
      {interactive && <GuideEvents key={slug} id={slug} />}
      <TopicChildren topic={topic} visible={visibleTopicIds(data.sources)} />
      {data.warning && <p className="warning">{data.warning}</p>}
      {items.length ? (
        <div className="sol-course">
          <section>
            <h2>查阅文章 <span className="counter">{items.length}</span></h2>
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
            <h2>{interactive ? "示例的适用范围" : "阅读提示"}</h2>
            <p>{topic.takeaway}</p>
          </aside>
        </div>
      ) : (
        <p>暂无可用原文。</p>
      )}
    </>
  );
}
