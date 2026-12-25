import { currentSession } from "../../../lib/current-session.js";
import { getSolutions } from "../../../lib/storage.js";
import { solutionList } from "../../../lib/solutions.js";
import { SolutionList } from "../../../components/solution-list.jsx";
import { AssignmentGuide } from "../../../components/assignment-guide.jsx";

export default async function Guides({ searchParams }) {
  const { tab } = await searchParams;
  if (tab !== "team" && tab !== "drafts") return <AssignmentGuide />;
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
