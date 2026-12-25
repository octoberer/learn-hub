import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { catalog } from "../../../../../lib/catalog.js";
import { hasSubtopics, knowledge, visibleTopicIds } from "../../../../../content/knowledge.js";
import { Icon } from "../../../../../components/icons.jsx";
import { Bookmark } from "../../../../../components/guide-tabs.jsx";
import { AssignmentLab } from "../../../../../components/assignment-lab.jsx";
import { GuideEvents } from "../../../../../components/guide-events.jsx";
import { KnowledgePath, TopicChildren } from "../../../../../components/knowledge-path.jsx";
import { StudyEvidence } from "../../../../../components/study-evidence.jsx";
import "../../../../../components/assignment.css";

function StudyExample({ topic, sources, cite }) {
  if (topic.example) return (
    <dl className="part-example" aria-label="示例">
      {topic.example.map(([title, text, source]) => (
        <div key={title}><dt>{title}</dt><dd>{text}{cite(source)}</dd></div>
      ))}
    </dl>
  );
  if (topic.matrix) return (
    <>
      <table className="part-matrix" aria-label={topic.name}>
        <thead><tr>{topic.matrix[0].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{topic.matrix.slice(1).map(([name, ...values]) => <tr key={name}>
          <th scope="row">{name}</th>{values.map((text, i) => <td key={topic.matrix[0][i + 1]}>{text}</td>)}
        </tr>)}</tbody>
      </table>
      <p className="matrix-path">{topic.matrixNote}</p>
      {cite(topic.matrixSource)}
    </>
  );
  const report = sources[topic.reportSource];
  return report ? (
    <div className="field-case">
      <strong>球场现场记录</strong>
      <p>{report.context} 这组数据包含度假区，不能直接推算单个球场高草区能节省多少人力。</p>
      {cite(topic.reportSource)}
    </div>
  ) : null;
}

function TopicArticles({ topic, items, selected }) {
  if (!items.length) return null;
  return (
    <section className="sol-course">
      <h2>查阅文章 <span className="counter">{items.length}</span></h2>
      {items.map((s) => (
        <details key={s.id} id={"ref-" + s.id} open={s.id === selected}>
          <summary>
            {s.question || s.title}
            <small>{s.publisher} · {s.title}</small>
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
  );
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
  const data = await catalog();
  if (!data) return null;
  const items = topic.sources.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
  const { ref, scenario, step } = await searchParams;
  const parent = hasSubtopics(topic);
  const sources = Object.fromEntries(items.map((s) => [s.id, s]));
  const evidence = parent ? {} : sources;
  const cite = id => id && <StudyEvidence guide={slug} source={evidence[id]} selected={ref} />;
  const interactive = slug === "charging" || slug === "feedback";
  const dispatch = slug === "assignment";
  return (
    <article className={dispatch ? "dispatch" : "study-page"}>
      <header>
        <KnowledgePath topic={topic}>{!!items.length && <Bookmark slug={slug} />}</KnowledgePath>
        <h1>{topic.name}</h1>
        <p className="event-lead"><strong>{topic.question}</strong>{topic.lead}</p>
        {cite(topic.leadSource)}
      </header>
      {data.warning && <p className="warning">{data.warning}</p>}
      <StudyExample topic={topic} sources={sources} cite={cite} />
      {interactive && <GuideEvents key={slug} id={slug} sources={evidence} selected={ref} mode={scenario} step={step} />}
      {dispatch && <AssignmentLab sources={evidence} />}
      {topic.takeaway && <aside className="study-note">
        <h2>{interactive ? "示例的适用范围" : "阅读提示"}</h2>
        <p>{topic.takeaway}</p>
        {cite(topic.takeawaySource)}
      </aside>}
      <TopicChildren topic={topic} visible={visibleTopicIds(data.sources)} />
      {parent && <TopicArticles topic={topic} items={items} selected={ref} />}
    </article>
  );
}
