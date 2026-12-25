import Link from "next/link";
import { notFound } from "next/navigation";
import { currentSession } from "../../../../lib/current-session.js";
import { loadSolution } from "../../../../lib/solution-service.js";
import { productNames, solutionId } from "../../../../lib/solutions.js";
import { SolutionReader } from "../../../../components/solution-reader.jsx";
import { Icon } from "../../../../components/icons.jsx";

export const metadata = { title: "内部解决方案" };

export default async function ReadGuide({ params }) {
  const { account } = await currentSession();
  if (!account) return null;
  const { id } = await params;
  if (!solutionId.test(id)) notFound();
  const item = await loadSolution(id, account, false);
  if (!item) notFound();
  return (
    <>
      <div className="sol-row">
        <Link href="/guides?tab=team" prefetch={false}>
          <Icon name="back" /> 方案库
        </Link>
        <span className="sol-muted">
          {item.author} · {item.updated.slice(0, 10)} · 团队可见
        </span>
        {item.mine && item.doc.url && (
          <Link className="button" prefetch={false} href={"/guides/" + id + "/edit"}>
            <Icon name="edit" />
            {item.hasDraft ? "继续编辑草稿" : "编辑信息"}
          </Link>
        )}
      </div>
      {item.doc.url ? (
        <article className="link-solution">
          <h1>{item.doc.title}</h1>
          <h2>解决的业务问题</h2>
          <p>{item.doc.summary}</p>
          {!!item.doc.products.length && <p>适用产品　{productNames(item.doc.products)}</p>}
          <a className="button green" href={item.doc.url} target="_blank" rel="noopener noreferrer">
            <Icon name="open" /> 打开原文档
          </a>
          <p className="sol-muted">{new URL(item.doc.url).hostname} · 访问权限由原平台管理</p>
        </article>
      ) : <SolutionReader doc={item.doc} />}
    </>
  );
}
