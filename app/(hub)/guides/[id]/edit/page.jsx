import { notFound } from "next/navigation";
import { currentSession } from "../../../../../lib/current-session.js";
import { loadSolution } from "../../../../../lib/solution-service.js";
import { solutionId } from "../../../../../lib/solutions.js";
import Link from "next/link";
import { SolutionLinkForm } from "../../../../../components/solution-link.jsx";
import { SolutionReader } from "../../../../../components/solution-reader.jsx";

export const metadata = { title: "编辑内部方案" };

export default async function EditGuide({ params }) {
  const { account } = await currentSession();
  if (!account) return null;
  const { id } = await params;
  if (!solutionId.test(id)) notFound();
  const entry = await loadSolution(id, account, true);
  if (!entry) notFound();
  if (entry.doc.url) return <SolutionLinkForm key={entry.version} entry={entry} />;
  return <>
    <div className="sol-row">
      <Link href={entry.hasDraft ? "/guides?tab=drafts" : "/guides?tab=team"}>返回方案库</Link>
      <span className="sol-muted">{entry.hasDraft ? "旧版草稿 · 仅自己可见" : "旧版方案"} · 只读</span>
      <Link href="/guides/new" className="button">登记新链接</Link>
    </div>
    <SolutionReader doc={entry.doc} />
  </>;
}
