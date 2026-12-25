import Link from "next/link";
import { ancestors, knowledge, topicHref } from "../content/knowledge.js";
import { Icon } from "./icons.jsx";

export function UnavailableTopic() {
  return (
    <div className="sol-empty">
      <h1>这个专题暂未开放</h1>
      <Link href="/guides" prefetch={false}>查看已发布的专题</Link>
    </div>
  );
}

export function KnowledgePath({ topic, children }) {
  return (
    <div className="knowledge-bar">
      <nav aria-label="专题路径">
        <Link href="/guides/knowledge" aria-label="外部专题目录" prefetch={false}>
          <span>外部专题</span>目录
        </Link>
        {ancestors(topic).map((parent) => (
          <span className="knowledge-ancestor" key={parent.id}>
            <span aria-hidden="true">/</span>
            <Link href={topicHref(parent)} title={parent.name} aria-label={parent.name} prefetch={false}>
              {parent.name}
            </Link>
          </span>
        ))}
      </nav>
      {children}
    </div>
  );
}

export function TopicCard({ topic, href = topicHref(topic) }) {
  return (
    <Link className={topic.placeholder ? "topic-card topic-placeholder" : "topic-card"} title={topic.preview} href={href} prefetch={false}>
      <Icon name="file" size={17} />
      <span>
        <strong>{topic.name}</strong>
        <small>{topic.placeholder ? "暂无正文" : topic.question ?? topic.summary}</small>
      </span>
      <Icon name="arrow" />
    </Link>
  );
}

export function TopicChildren({ topic, visible, heading: Heading = "h2", renderItem }) {
  const items = knowledge.filter((t) => t.parentId === topic.id && visible.has(t.id));
  if (!items.length) return null;
  return (
    <section className="branch-topics" aria-label="专题">
      <Heading><Icon name="layers" /> 专题 <span className="counter">{items.length}</span></Heading>
      <ul>
        {items.map((t) => (
          <li key={t.id}>{renderItem?.(t) ?? <TopicCard topic={t} />}</li>
        ))}
      </ul>
    </section>
  );
}
