import { currentSession } from "../../../lib/current-session.js";
import { getSolutions } from "../../../lib/storage.js";
import { solutionList } from "../../../lib/solutions.js";
import { SolutionList } from "../../../components/solution-list.jsx";
import { redirect } from "next/navigation";
import { assignmentPath, readCase } from "../../../lib/assignment.js";
import { MowerTopic } from "../../../components/mower-topic.jsx";
import { mowerTitle } from "../../../content/mower.js";

export async function generateMetadata({ searchParams }) {
  const { tab } = await searchParams;
  return { title: tab === "drafts" ? "我的草稿 · 内部解决方案" : tab === "team" ? "团队方案 · 内部解决方案" : mowerTitle };
}

export default async function Guides({ searchParams }) {
  const { tab, case: scenario } = await searchParams;
  if (tab !== "team" && tab !== "drafts") {
    // Keep links copied from the previous default simulation working.
    if (readCase(scenario)) redirect(assignmentPath + "?case=" + scenario);
    return <MowerTopic />;
  }
  const { account } = await currentSession();
  if (!account) return null;
  const rows = await getSolutions().catch(() => null);
  if (!rows)
    return (
      <p className="warning" role="alert">
        方案库暂时无法读取，请稍后刷新。外部知识专题仍可单独打开。
      </p>
    );
  return <SolutionList rows={solutionList(rows, account)} draft={tab === "drafts"} />;
}
