import Link from "next/link";
import { notFound } from "next/navigation";
import { currentSession } from "../../../../lib/current-session.js";
import { loadSolution } from "../../../../lib/solution-service.js";
import { solutionId } from "../../../../lib/solutions.js";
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
        {item.mine && (
          <Link className="button" prefetch={false} href={"/guides/" + id + "/edit"}>
            <Icon name="edit" />
            {item.hasDraft ? "继续编辑草稿" : "编辑方案"}
          </Link>
        )}
      </div>
      <SolutionReader doc={item.doc} />
    </>
  );
}
