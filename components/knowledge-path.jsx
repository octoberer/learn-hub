import Link from "next/link";
import { ancestors, knowledge, topicHref } from "../content/knowledge.js";
import { mowerHref, mowerPart } from "../content/mower.js";
import { Icon } from "./icons.jsx";

export function KnowledgePath({ topic, children }) {
  const part = mowerPart(topic?.mowerPartId);
  return (
    <div className="knowledge-bar">
      <nav aria-label="专题路径">
        <Link href="/guides/knowledge" prefetch={false}>
          <Icon name="back" size={14} /> 外部专题目录
        </Link>
        {ancestors(topic).map((parent) => (
          <span key={parent.id}>
            <span aria-hidden="true"> / </span>
            <Link
              href={part && parent.id === "mower" ? mowerHref(part) + "#reading" : topicHref(parent)}
              prefetch={false}
            >
              {parent.name}
            </Link>
          </span>
        ))}
      </nav>
      {children}
    </div>
  );
}

export function TopicCard({ topic, href = topicHref(topic), children }) {
  return (
    <Link className="topic-card" title={topic.preview} href={href} prefetch={false}>
      <span className="topic-type">
        <Icon name="layers" size={16} />
        专题
      </span>
      <span>
        <strong>{topic.name}</strong>
        <small>{children ?? topic.question}</small>
      </span>
      <Icon name="arrow" />
    </Link>
  );
}

export function TopicChildren({ topic, sources }) {
  return knowledge
    .filter((t) => t.parentId === topic.id && (!t.sources.length || sources.some((s) => t.sources.includes(s.id))))
    .map((t) => <TopicCard key={t.id} topic={t} />);
}
