import { notFound } from "next/navigation";
import { currentSession } from "../../../../../lib/current-session.js";
import { loadSolution } from "../../../../../lib/solution-service.js";
import { solutionId } from "../../../../../lib/solutions.js";
import { SolutionEditor } from "../../../../../components/solution-editor.jsx";

export const metadata = { title: "编辑内部方案" };

export default async function EditGuide({ params }) {
  const { account } = await currentSession();
  if (!account) return null;
  const { id } = await params;
  if (!solutionId.test(id)) notFound();
  const entry = await loadSolution(id, account, true);
  if (!entry) notFound();
  return <SolutionEditor key={entry.version} entry={entry} />;
}
