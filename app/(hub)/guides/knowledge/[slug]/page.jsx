import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { catalog } from "../../../../../lib/catalog.js";
import { ancestors, hasSubtopics, knowledge, topicHref, visibleTopicIds } from "../../../../../content/knowledge.js";
import { Icon } from "../../../../../components/icons.jsx";
import { Bookmark } from "../../../../../components/guide-tabs.jsx";
import { AssignmentLab } from "../../../../../components/assignment-lab.jsx";
import { GuideEvents } from "../../../../../components/guide-events.jsx";
import { StudyLayout } from "../../../../../components/knowledge-list.jsx";
import { KnowledgePath, TopicChildren, UnavailableTopic } from "../../../../../components/knowledge-path.jsx";
import { StudyLink, StudyText } from "../../../../../components/study-text.jsx";
import "../../../../../components/assignment.css";

function StudyExample({ topic, report, sources }) {
  if (topic.example) return (
    <dl className="part-example" aria-label="示例">
      {topic.example.map(([title, text]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd><StudyText text={text} sources={sources} guide={topic.id} /></dd>
        </div>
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
      <p><StudyText text={topic.matrixNote} sources={sources} guide={topic.id} /></p>
    </>
  );
  return report ? (
    <p className="field-case">
      据<StudyLink source={sources[report.id]} guide={topic.id}>球场现场走访记录</StudyLink>，
      {report.context} 这组数据包含度假区，不能直接推算单个球场高草区能节省多少人力。
    </p>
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
  const links = parent ? {} : Object.fromEntries(items.map(({ id, title, publisher }) => [
    id, { id, title, publisher, returned: ref === id },
  ]));
  const interactive = !topic.placeholder && (slug === "charging" || slug === "feedback");
  const dispatch = !topic.placeholder && slug === "assignment";
  const visible = visibleTopicIds(data.sources);
  if (!visible.has(slug)) return <UnavailableTopic />;
  const topics = knowledge.map(t => ({
    id: t.id, parentId: t.parentId, name: t.name, question: t.question, placeholder: t.placeholder, href: topicHref(t), available: visible.has(t.id),
  }));
  return (
    <StudyLayout key={slug} current={slug} topics={topics} path={ancestors(topic).map(t => t.id)}
      wide={interactive || dispatch}
      toolbar={<KnowledgePath topic={topic}><Bookmark slug={slug} /></KnowledgePath>}>
      <article className={dispatch ? "dispatch" : interactive ? "study-page" : "study-page study-article"}>
        <header>
          <h1>{topic.question ?? topic.name}</h1>
          {topic.placeholder && !parent && <span className="sol-muted">暂无正文</span>}
        </header>
        {topic.lead && <p><StudyText text={topic.lead} sources={links} guide={slug} /></p>}
        {data.warning && <p className="warning">{data.warning}</p>}
        {topic.paragraphs?.map((text, i) => (
          <p key={i}><StudyText text={text} sources={links} guide={slug} /></p>
        ))}
        {!topic.placeholder && <StudyExample topic={topic} report={items.find(s => s.id === topic.reportSource)} sources={links} />}
        {interactive && <GuideEvents key={slug} id={slug} sources={links} selected={ref} mode={scenario} step={step} />}
        {dispatch && <AssignmentLab sources={links} />}
        {topic.takeaway && <p className="study-conclusion"><StudyText text={topic.takeaway} sources={links} guide={slug} /></p>}
        <TopicChildren topic={topic} visible={visible} />
        {parent && <TopicArticles topic={topic} items={items} selected={ref} />}
      </article>
    </StudyLayout>
  );
}
