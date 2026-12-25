import Link from "next/link";
import { mowerHref, mowerNumber, mowerPart, mowerPath, mowerTitle } from "../content/mower.js";

export function KnowledgePath({ topic, children }) {
  const part = mowerPart(topic?.mowerPartId);
  return (
    <div className="knowledge-bar">
      <nav aria-label="专题路径">
        <Link href="/guides/knowledge" prefetch={false}>
          外部专题目录
        </Link>
        {part && (
          <>
            <span aria-hidden="true">/</span>
            <Link href={mowerPath} prefetch={false} title={mowerTitle}>
              <span className="knowledge-full">{mowerTitle}</span>
              <span className="knowledge-short">整机专题</span>
            </Link>
            <span aria-hidden="true">/</span>
            <Link href={mowerHref(part) + "#reading"} prefetch={false}>
              {mowerNumber(part)} {part.name}
            </Link>
          </>
        )}
        {!topic && (
          <>
            <span aria-hidden="true">/</span>
            <span aria-current="page">母专题</span>
          </>
        )}
      </nav>
      {children}
    </div>
  );
}
